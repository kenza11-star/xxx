package com.littleunits.game;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.pm.PackageManager;
import android.os.Build;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.Closeable;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** Point-to-point Wi-Fi and Bluetooth connections for one nearby expedition. */
public final class Nearby {
    private static final int PERMISSION_REQUEST = 640;
    private static final int MAX_PACKET = 32768;
    private static final UUID SERVICE = UUID.fromString("228b0618-0f3b-4a87-9043-d015cc65b1a5");
    private final MainActivity activity;
    private final WebView web;
    private final ExecutorService workers = Executors.newCachedThreadPool();
    private final Map<String, Peer> peers = new ConcurrentHashMap<>();
    private final AtomicInteger nextId = new AtomicInteger();
    private volatile int current = -1;
    private volatile Closeable listener;
    private volatile Closeable connecting;
    private Runnable onPermission;
    private boolean disposed;

    Nearby(MainActivity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    @JavascriptInterface public boolean bluetoothSupported() {
        return activity.getPackageManager().hasSystemFeature("android.hardware.bluetooth");
    }

    @JavascriptInterface public void host(int ticket, String mode) {
        start(ticket, mode, () -> {
            if ("wifi".equals(mode)) hostWifi(ticket);
            else hostBluetooth(ticket);
        });
    }

    @JavascriptInterface public void join(int ticket, String mode, String address) {
        start(ticket, mode, () -> {
            if ("wifi".equals(mode)) joinWifi(ticket, address);
            else joinBluetooth(ticket, address);
        });
    }

    private void start(int ticket, String mode, LinkOperation operation) {
        activity.runOnUiThread(() -> {
            closeSession();
            if (disposed) return;
            current = ticket;
            Runnable startWork = () -> workers.execute(() -> {
                if (current != ticket) return;
                try {
                    operation.run();
                } catch (IOException | IllegalArgumentException | SecurityException error) {
                    if (current == ticket) emit(ticket, "error", "", "nearby-connection");
                }
            });
            if ("bluetooth".equals(mode)) bluetoothPermission(startWork, ticket);
            else if ("wifi".equals(mode)) startWork.run();
            else emit(ticket, "error", "", "nearby-connection");
        });
    }

    @JavascriptInterface public void paired() {
        activity.runOnUiThread(() -> bluetoothPermission(() -> {
            JSONArray rows = new JSONArray();
            BluetoothManager manager = activity.getSystemService(BluetoothManager.class);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter != null && adapter.isEnabled()) {
                for (BluetoothDevice device : adapter.getBondedDevices()) {
                    JSONObject item = new JSONObject();
                    try {
                        item.put("address", device.getAddress());
                        item.put("name", device.getName() == null ? device.getAddress() : device.getName());
                        rows.put(item);
                    } catch (JSONException ignored) { }
                }
            }
            emit(-1, "devices", "", rows.toString());
        }, -1));
    }

    private void bluetoothPermission(Runnable run, int ticket) {
        if (Build.VERSION.SDK_INT < 31 || activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)
                == PackageManager.PERMISSION_GRANTED) {
            run.run();
            return;
        }
        onPermission = () -> {
            if (activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED) {
                run.run();
            } else emit(ticket, "error", "", "nearby-permission");
        };
        activity.requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, PERMISSION_REQUEST);
    }

    void permissionsChanged(int request) {
        if (request != PERMISSION_REQUEST) return;
        Runnable callback = onPermission;
        onPermission = null;
        if (callback != null && !disposed) callback.run();
    }

    private void hostWifi(int ticket) throws IOException {
        Inet4Address local = wifiAddress();
        if (local == null) {
            emit(ticket, "error", "", "nearby-wifi");
            return;
        }
        try (ServerSocket server = new ServerSocket()) {
            if (!setListener(ticket, server)) return;
            server.bind(new InetSocketAddress(local, 0));
            emit(ticket, "hosting", "", local.getHostAddress() + ":" + server.getLocalPort());
            while (current == ticket) {
                Socket socket = server.accept();
                attachWifi(ticket, "p" + nextId.incrementAndGet(), socket);
            }
        }
    }

    private Inet4Address wifiAddress() throws IOException {
        Inet4Address preferred = null;
        Inet4Address fallback = null;
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || network.isLoopback()) continue;
            for (InetAddress address : Collections.list(network.getInetAddresses())) {
                if (!(address instanceof Inet4Address) || !address.isSiteLocalAddress()) continue;
                String name = network.getName();
                if (name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("softap")
                    || name.equals("wlan1")) return (Inet4Address) address;
                if (name.startsWith("wlan") || name.startsWith("eth")) preferred = (Inet4Address) address;
                else if (!name.startsWith("rmnet") && !name.startsWith("tun")) fallback = (Inet4Address) address;
            }
        }
        return preferred == null ? fallback : preferred;
    }

    private void joinWifi(int ticket, String address) throws IOException {
        if (!address.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}:[0-9]{1,5}")) throw new IOException("Invalid LAN address");
        String[] parts = address.split(":");
        InetAddress destination = InetAddress.getByName(parts[0]);
        if (!(destination instanceof Inet4Address) || !destination.isSiteLocalAddress()) throw new IOException("LAN address required");
        Socket socket = new Socket();
        if (!setConnecting(ticket, socket)) { closeLink(socket); return; }
        try {
            socket.connect(new InetSocketAddress(destination, Integer.parseInt(parts[1])), 6500);
            attachWifi(ticket, "host", socket);
        } catch (IOException | IllegalArgumentException error) {
            closeLink(socket);
            throw error;
        }
    }

    private void attachWifi(int ticket, String id, Socket socket) throws IOException {
        socket.setTcpNoDelay(true);
        attach(ticket, id, socket, socket.getInputStream(), socket.getOutputStream());
    }

    private BluetoothAdapter bluetooth(int ticket) {
        BluetoothManager manager = activity.getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null || !adapter.isEnabled()) {
            emit(ticket, "error", "", "nearby-bluetooth");
            return null;
        }
        return adapter;
    }

    private void hostBluetooth(int ticket) throws IOException {
        BluetoothAdapter adapter = bluetooth(ticket);
        if (adapter == null) return;
        try (BluetoothServerSocket server = adapter.listenUsingRfcommWithServiceRecord("Little Units", SERVICE)) {
            if (!setListener(ticket, server)) return;
            emit(ticket, "hosting", "", "");
            while (current == ticket) {
                BluetoothSocket socket = server.accept();
                attach(ticket, "p" + nextId.incrementAndGet(), socket, socket.getInputStream(), socket.getOutputStream());
            }
        }
    }

    private void joinBluetooth(int ticket, String address) throws IOException {
        BluetoothAdapter adapter = bluetooth(ticket);
        if (adapter == null) return;
        BluetoothDevice device = adapter.getRemoteDevice(address);
        if (device.getBondState() != BluetoothDevice.BOND_BONDED) throw new IOException("Device is not paired");
        BluetoothSocket socket = device.createRfcommSocketToServiceRecord(SERVICE);
        if (!setConnecting(ticket, socket)) { closeLink(socket); return; }
        try {
            socket.connect();
            attach(ticket, "host", socket, socket.getInputStream(), socket.getOutputStream());
        } catch (IOException error) {
            closeLink(socket);
            throw error;
        }
    }

    private synchronized boolean setListener(int ticket, Closeable socket) {
        if (current != ticket) return false;
        listener = socket;
        return true;
    }

    private synchronized boolean setConnecting(int ticket, Closeable socket) {
        if (current != ticket) return false;
        connecting = socket;
        return true;
    }

    private synchronized void attach(int ticket, String id, Closeable link, InputStream input, OutputStream output) {
        if (current != ticket || peers.size() >= 3) { closeLink(link); return; }
        Peer peer = new Peer(ticket, id, link, new DataInputStream(input), new DataOutputStream(output));
        peers.put(id, peer);
        emit(ticket, "connected", id, "");
        workers.execute(peer::read);
        workers.execute(peer::write);
    }

    @JavascriptInterface public void send(int ticket, String id, String payload, boolean replaceable) {
        Peer peer = peers.get(id);
        if (current == ticket && peer != null && peer.ticket == ticket && payload.length() <= MAX_PACKET) {
            peer.offer(payload.getBytes(StandardCharsets.UTF_8), replaceable);
        }
    }

    @JavascriptInterface public void drop(int ticket, String id) {
        Peer peer = peers.get(id);
        if (current == ticket && peer != null && peer.ticket == ticket) peer.close();
    }

    @JavascriptInterface public void close(int ticket) {
        activity.runOnUiThread(() -> { if (ticket == current) closeSession(); });
    }

    @JavascriptInterface public void copyCode(String code) {
        if (!code.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}:[0-9]{1,5}/[0-9]{6}")) return;
        activity.runOnUiThread(() -> {
            ClipboardManager clipboard = activity.getSystemService(ClipboardManager.class);
            if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("Little Units", code));
        });
    }

    @JavascriptInterface public void frameRate(int limit) {
        activity.runOnUiThread(() -> {
            Display display = activity.getWindowManager().getDefaultDisplay();
            Display.Mode active = display.getMode();
            Display.Mode selected = active;
            float best = Float.POSITIVE_INFINITY;
            for (Display.Mode mode : display.getSupportedModes()) {
                if (mode.getPhysicalWidth() != active.getPhysicalWidth() ||
                    mode.getPhysicalHeight() != active.getPhysicalHeight()) continue;
                float hz = mode.getRefreshRate();
                float score = limit == 0 ? -hz : (hz < limit - 1 ? 1000 - hz :
                    10 * Math.abs(hz - Math.max(1, Math.round(hz / limit)) * limit) + hz / 100);
                if (score < best) { best = score; selected = mode; }
            }
            WindowManager.LayoutParams params = activity.getWindow().getAttributes();
            params.preferredDisplayModeId = selected.getModeId();
            activity.getWindow().setAttributes(params);
        });
    }

    private synchronized void closeSession() {
        current = -1;
        onPermission = null;
        closeLink(listener);
        closeLink(connecting);
        listener = null;
        connecting = null;
        for (Peer peer : peers.values()) peer.close();
        peers.clear();
    }

    void dispose() {
        disposed = true;
        closeSession();
        workers.shutdownNow();
    }

    private static void closeLink(Closeable link) {
        if (link != null) try { link.close(); } catch (IOException ignored) { }
    }

    private void emit(int ticket, String kind, String id, String value) {
        JSONObject message = new JSONObject();
        try {
            message.put("ticket", ticket);
            message.put("kind", kind);
            message.put("id", id);
            message.put("value", value);
        } catch (JSONException ignored) { return; }
        activity.runOnUiThread(() -> {
            if (!disposed && (ticket == -1 || current == ticket)) web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('little-units-nearby',{detail:JSON.parse(" +
                JSONObject.quote(message.toString()) + ")}))", null);
        });
    }

    private interface LinkOperation { void run() throws IOException; }

    private final class Peer {
        final int ticket;
        final String id;
        final Closeable link;
        final DataInputStream input;
        final DataOutputStream output;
        final ArrayDeque<byte[]> queue = new ArrayDeque<>();
        byte[] latest;
        boolean closed;

        Peer(int ticket, String id, Closeable link, DataInputStream input, DataOutputStream output) {
            this.ticket = ticket; this.id = id; this.link = link;
            this.input = input; this.output = output;
        }

        void read() {
            try {
                while (true) {
                    int size = input.readInt();
                    if (size < 1 || size > MAX_PACKET) break;
                    byte[] message = new byte[size];
                    input.readFully(message);
                    emit(ticket, "packet", id, new String(message, StandardCharsets.UTF_8));
                }
            } catch (IOException ignored) { } finally { close(); }
        }

        synchronized void offer(byte[] payload, boolean replaceable) {
            if (closed || payload.length > MAX_PACKET) return;
            if (replaceable) latest = payload;
            else if (queue.size() < 64) queue.addLast(payload);
            else { close(); return; }
            notifyAll();
        }

        private synchronized byte[] next() throws InterruptedException {
            while (!closed && queue.isEmpty() && latest == null) wait();
            if (closed) return null;
            if (!queue.isEmpty()) return queue.removeFirst();
            byte[] packet = latest;
            latest = null;
            return packet;
        }

        void write() {
            try {
                byte[] packet;
                while ((packet = next()) != null) {
                    output.writeInt(packet.length);
                    output.write(packet);
                    output.flush();
                }
            } catch (IOException | InterruptedException ignored) { } finally { close(); }
        }

        synchronized void close() {
            if (closed) return;
            closed = true;
            closeLink(link);
            notifyAll();
            if (peers.remove(id, this)) emit(ticket, "closed", id, "");
        }
    }
}
