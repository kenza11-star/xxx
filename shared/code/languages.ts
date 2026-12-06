export type Era = 'Ancient Logic' | 'Mechanical Era' | 'Early Computing' | 'Modern Programming' | 'Web & Mobile' | 'System & Embedded' | 'AI & Quantum';
export interface Language {
  id: string; name: string; year: number; creator: string; era: Era; paradigms: string[]; summary: string;
  /** a complete, valid sample program (hello-world where the language has standard output) */ hello: string;
  keywords: string[]; types?: string[];
  line?: string[]; block?: [string, string][]; quotes: string[]; caseInsensitive?: boolean;
  /** completion snippets: trigger -> body */ snippets?: Record<string, string>;
}
const reg = new Map<string, Language>();
/** Extensible registry: call registerLanguage to add or replace an entry; nothing is hard-coded elsewhere. */
export function registerLanguage(l: Language): Language {
  if (!l.id || !l.hello || !l.keywords.length) throw new Error('incomplete language ' + l.id);
  reg.set(l.id, l); return l;
}
export const languages = (): Language[] => [...reg.values()].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
export const getLanguage = (id: string) => reg.get(id);
export const byEra = (era: Era) => languages().filter(l => l.era === era);

const L = (id: string, name: string, year: number, creator: string, era: Era, paradigms: string[], summary: string, hello: string, keywords: string, x: Partial<Language> = {}) =>
  registerLanguage({ id, name, year, creator, era, paradigms, summary, hello, keywords: keywords.split(' '), quotes: ['"'], ...x });

L('assembly', 'Assembly', 1949, 'Kathleen Booth (first assembler, 1947) and EDSAC initial orders', 'Early Computing', ['imperative', 'low-level'],
  'Symbolic names for machine instructions. Each line maps almost one to one to a CPU instruction.',
  'section .data\nmsg db "Hello, World!", 10\nsection .text\nglobal _start\n_start:\n  mov rax, 1\n  mov rdi, 1\n  mov rsi, msg\n  mov rdx, 14\n  syscall\n  mov rax, 60\n  xor rdi, rdi\n  syscall\n',
  'mov add sub mul div cmp jmp je jne jl jg call ret push pop xor and or not syscall section global', { line: [';'], caseInsensitive: true, types: ['rax', 'rbx', 'rcx', 'rdx', 'rsi', 'rdi', 'rsp', 'rbp', 'db', 'dw', 'dd', 'dq'] });
L('fortran', 'FORTRAN', 1957, 'John Backus and the IBM team', 'Early Computing', ['imperative', 'numeric'],
  'The first widely used high-level language, built for scientific calculation.', '      PROGRAM HELLO\n      PRINT *, \'Hello, World!\'\n      END\n',
  'program end print do if then else endif continue subroutine function call integer real write read', { line: ['!'], quotes: ["'"], caseInsensitive: true, types: ['integer', 'real', 'logical', 'character'] });
L('lisp', 'Lisp', 1958, 'John McCarthy', 'Early Computing', ['functional', 'symbolic'],
  'Programs are lists, so programs can build programs. Influenced a long line of AI research.', '(format t "Hello, World!~%")\n',
  'defun defvar let lambda if cond setq quote progn loop and or not car cdr cons', { line: [';'], caseInsensitive: true });
L('algol', 'ALGOL 60', 1960, 'An international committee (Backus, Naur, Perlis and others)', 'Early Computing', ['imperative', 'structured'],
  'Introduced block structure and the notation for describing grammars (BNF). Ancestor of Pascal and C.', 'begin\n  comment ALGOL 60 defines no input or output, so the sample computes a value instead;\n  integer procedure factorial(n); value n; integer n;\n    factorial := if n < 2 then 1 else n * factorial(n - 1);\n  integer result;\n  result := factorial(5)\nend\n',
  'begin end if then else for do while integer real boolean procedure comment goto', { quotes: ['"'], caseInsensitive: true });
L('cobol', 'COBOL', 1959, 'CODASYL committee (influenced by Grace Hopper\'s FLOW-MATIC)', 'Early Computing', ['imperative', 'business'],
  'Designed for business records with English-like statements. Still runs banking systems.', '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. HELLO.\n       PROCEDURE DIVISION.\n           DISPLAY "Hello, World!".\n           STOP RUN.\n',
  'identification division program-id procedure display stop run move add subtract perform if else end-if data working-storage pic', { line: ['*>'], quotes: ['"', "'"], caseInsensitive: true });
L('basic', 'BASIC', 1964, 'John Kemeny and Thomas Kurtz', 'Early Computing', ['imperative'],
  'Created at Dartmouth so students outside science could program. Numbered lines and GOTO.', '10 PRINT "Hello, World!"\n20 END\n',
  'print input let if then else for to next goto gosub return end rem dim', { caseInsensitive: true, line: ['REM '] });
L('smalltalk', 'Smalltalk', 1972, 'Alan Kay, Dan Ingalls, Adele Goldberg (Xerox PARC)', 'Early Computing', ['object-oriented', 'reflective'],
  'Everything is an object and every action is a message. Origin of the graphical programming environment.', "Transcript show: 'Hello, World!'; cr.\n", 'self super true false nil thisContext', { quotes: ["'"], block: [['"', '"']] });
L('pascal', 'Pascal', 1970, 'Niklaus Wirth', 'Early Computing', ['imperative', 'structured'],
  'Designed to teach structured programming with strict types.', "program Hello;\nbegin\n  writeln('Hello, World!');\nend.\n",
  'program begin end var const type procedure function if then else for to do while repeat until case of record array', { quotes: ["'"], caseInsensitive: true, block: [['{', '}'], ['(*', '*)']], types: ['integer', 'real', 'boolean', 'char', 'string'] });
L('c', 'C', 1972, 'Dennis Ritchie (Bell Labs)', 'Modern Programming', ['imperative', 'procedural'],
  'Small, fast and close to the hardware. Unix and most operating systems are written in it.', '#include <stdio.h>\n\nint main(void) {\n  puts("Hello, World!");\n  return 0;\n}\n',
  'if else for while do switch case break continue return struct union enum typedef sizeof static const extern goto', { line: ['//'], block: [['/*', '*/']], types: ['int', 'char', 'float', 'double', 'void', 'long', 'short', 'unsigned', 'size_t'], snippets: { for: 'for (int i = 0; i < n; i++) {\n  \n}', main: 'int main(void) {\n  return 0;\n}' } });
L('prolog', 'Prolog', 1972, 'Alain Colmerauer and Philippe Roussel', 'Early Computing', ['logic', 'declarative'],
  'Programs are facts and rules; the system searches for answers by logical inference.', ":- initialization(main).\nmain :- write('Hello, World!'), nl.\n", 'is not true fail halt', { line: ['%'], quotes: ["'", '"'], block: [['/*', '*/']] });
L('sql', 'SQL', 1974, 'Donald Chamberlin and Raymond Boyce (IBM)', 'Early Computing', ['declarative', 'query'],
  'Describes the data you want and lets the database decide how to fetch it.', "SELECT 'Hello, World!' AS greeting;\n",
  'select from where group by having order insert into values update set delete create table drop alter join inner left right on as and or not null limit distinct', { line: ['--'], block: [['/*', '*/']], quotes: ["'"], caseInsensitive: true, types: ['int', 'integer', 'text', 'varchar', 'real', 'date'] });
L('ada', 'Ada', 1980, 'Jean Ichbiah (CII Honeywell Bull) for the US Department of Defense', 'System & Embedded', ['imperative', 'concurrent'],
  'Built for safety-critical software with strong typing and tasking.', 'with Ada.Text_IO;\n\nprocedure Hello is\nbegin\n  Ada.Text_IO.Put_Line ("Hello, World!");\nend Hello;\n',
  'with use procedure function is begin end if then else elsif loop while for in out return type record package body task', { line: ['--'], caseInsensitive: true });
L('objc', 'Objective-C', 1984, 'Brad Cox and Tom Love', 'Modern Programming', ['object-oriented', 'imperative'],
  'C with Smalltalk-style messaging. The main Apple platform language before Swift.', '#import <Foundation/Foundation.h>\n\nint main(void) {\n  @autoreleasepool {\n    NSLog(@"Hello, World!");\n  }\n  return 0;\n}\n',
  'if else for while do switch case break continue return @interface @implementation @end @property self super nil YES NO', { line: ['//'], block: [['/*', '*/']], types: ['int', 'char', 'float', 'double', 'void', 'id', 'BOOL', 'NSString'] });
L('cpp', 'C++', 1985, 'Bjarne Stroustrup (started 1979 as C with Classes)', 'Modern Programming', ['multi-paradigm', 'object-oriented'],
  'C plus classes, templates and zero-cost abstractions for performance-critical software.', '#include <iostream>\n\nint main() {\n  std::cout << "Hello, World!\\n";\n  return 0;\n}\n',
  'if else for while do switch case break continue return class struct template typename namespace using public private protected virtual new delete const constexpr auto', { line: ['//'], block: [['/*', '*/']], types: ['int', 'char', 'float', 'double', 'void', 'bool', 'long', 'string', 'vector'] });
L('erlang', 'Erlang', 1986, 'Joe Armstrong, Robert Virding and Mike Williams (Ericsson)', 'System & Embedded', ['functional', 'concurrent'],
  'Lightweight processes and fault tolerance for telephone switches.', '-module(hello).\n-export([main/0]).\n\nmain() ->\n    io:format("Hello, World!~n").\n', 'module export import fun case of if when end receive after try catch spawn', { line: ['%'] });
L('perl', 'Perl', 1987, 'Larry Wall', 'Web & Mobile', ['multi-paradigm', 'scripting'], 'Text processing glue that powered early web scripts.', 'print "Hello, World!\\n";\n',
  'my our local sub if elsif else unless while until for foreach return use package print', { line: ['#'], quotes: ['"', "'"] });
L('haskell', 'Haskell', 1990, 'A committee of researchers (first report 1990)', 'Modern Programming', ['functional', 'lazy'], 'Pure functions and strong static types, with evaluation on demand.', 'main :: IO ()\nmain = putStrLn "Hello, World!"\n',
  'module import where let in if then else case of data type class instance do deriving', { line: ['--'], block: [['{-', '-}']], types: ['Int', 'Integer', 'Double', 'Bool', 'Char', 'String', 'IO'] });
L('python', 'Python', 1991, 'Guido van Rossum', 'Modern Programming', ['multi-paradigm', 'scripting'], 'Readable syntax with indentation as structure; widely used in education, science and automation.', 'print("Hello, World!")\n',
  'def class if elif else for while in return import from as try except finally with lambda yield pass break continue and or not is None True False', { line: ['#'], quotes: ['"', "'"], types: ['int', 'str', 'float', 'list', 'dict', 'set', 'tuple', 'bool'], snippets: { for: 'for i in range(n):\n    ', def: 'def name():\n    ' } });
L('lua', 'Lua', 1993, 'Roberto Ierusalimschy, Waldemar Celes and Luiz Henrique de Figueiredo (PUC-Rio)', 'System & Embedded', ['scripting', 'embedded'], 'A tiny embeddable language used for game scripting.', 'print("Hello, World!")\n',
  'and break do else elseif end false for function goto if in local nil not or repeat return then true until while', { line: ['--'], quotes: ['"', "'"], block: [['--[[', ']]']] });
L('ruby', 'Ruby', 1995, 'Yukihiro Matsumoto', 'Web & Mobile', ['object-oriented', 'scripting'], 'Designed for programmer happiness; everything is an object.', 'puts "Hello, World!"\n',
  'def class module end if elsif else unless while until for in do begin rescue ensure return yield self nil true false and or not', { line: ['#'], quotes: ['"', "'"] });
L('java', 'Java', 1995, 'James Gosling (Sun Microsystems)', 'Modern Programming', ['object-oriented'], 'Write once, run anywhere on the Java Virtual Machine.', 'public class Hello {\n  public static void main(String[] args) {\n    System.out.println("Hello, World!");\n  }\n}\n',
  'public private protected static final class interface extends implements new return if else for while do switch case break continue try catch finally throw throws import package this super', { line: ['//'], block: [['/*', '*/']], types: ['int', 'long', 'double', 'float', 'boolean', 'char', 'String', 'void', 'byte', 'short'] });
L('javascript', 'JavaScript', 1995, 'Brendan Eich (Netscape)', 'Web & Mobile', ['multi-paradigm', 'event-driven'], 'The language of the web browser, now also used on servers.', 'console.log("Hello, World!");\n',
  'function const let var if else for while do switch case break continue return class extends new this import export from async await try catch finally throw typeof null undefined true false', { line: ['//'], block: [['/*', '*/']], quotes: ['"', "'", '`'], snippets: { for: 'for (let i = 0; i < n; i++) {\n  \n}', fn: 'function name() {\n  \n}' } });
L('php', 'PHP', 1995, 'Rasmus Lerdorf', 'Web & Mobile', ['imperative', 'scripting'], 'Server-side scripting embedded in web pages.', '<?php\necho "Hello, World!\\n";\n',
  'function class if elseif else for foreach while do switch case break continue return echo print new public private protected static namespace use try catch finally throw', { line: ['//', '#'], block: [['/*', '*/']], quotes: ['"', "'"] });
L('csharp', 'C#', 2000, 'Anders Hejlsberg (Microsoft)', 'Modern Programming', ['object-oriented', 'multi-paradigm'], 'A modern language for the .NET platform.', 'Console.WriteLine("Hello, World!");\n',
  'public private protected static class interface struct new return if else for foreach while do switch case break continue try catch finally throw using namespace var async await', { line: ['//'], block: [['/*', '*/']], types: ['int', 'long', 'double', 'float', 'bool', 'char', 'string', 'void', 'object'] });
L('scala', 'Scala', 2004, 'Martin Odersky (EPFL)', 'Modern Programming', ['functional', 'object-oriented'], 'Combines object-oriented and functional programming on the JVM.', '@main def hello(): Unit =\n  println("Hello, World!")\n',
  'def val var class object trait extends with new if else for while match case return import package yield given using', { line: ['//'], block: [['/*', '*/']], types: ['Int', 'Long', 'Double', 'Boolean', 'String', 'Unit', 'Any'] });
L('go', 'Go', 2009, 'Robert Griesemer, Rob Pike and Ken Thompson (Google)', 'System & Embedded', ['concurrent', 'imperative'], 'Simple, fast to compile, with built-in concurrency through goroutines.', 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello, World!")\n}\n',
  'package import func var const type struct interface map chan go defer select if else for range switch case break continue return fallthrough', { line: ['//'], block: [['/*', '*/']], quotes: ['"', '`'], types: ['int', 'string', 'bool', 'float64', 'byte', 'rune', 'error'] });
L('rust', 'Rust', 2010, 'Graydon Hoare, then Mozilla (1.0 in 2015)', 'System & Embedded', ['systems', 'functional'], 'Memory safety without a garbage collector, enforced by ownership and borrowing.', 'fn main() {\n    println!("Hello, World!");\n}\n',
  'fn let mut const static struct enum impl trait use mod pub if else for while loop match return break continue as ref move unsafe where', { line: ['//'], block: [['/*', '*/']], types: ['i32', 'i64', 'u8', 'u32', 'u64', 'f32', 'f64', 'bool', 'char', 'str', 'String', 'usize'] });
L('kotlin', 'Kotlin', 2011, 'JetBrains (1.0 in 2016)', 'Web & Mobile', ['object-oriented', 'functional'], 'Concise and null-safe; the preferred language for Android apps.', 'fun main() {\n    println("Hello, World!")\n}\n',
  'fun val var class object interface when if else for while do return break continue try catch finally throw import package is in as null', { line: ['//'], block: [['/*', '*/']], types: ['Int', 'Long', 'Double', 'Boolean', 'String', 'Unit', 'Any'] });
L('dart', 'Dart', 2011, 'Lars Bak and Kasper Lund (Google)', 'Web & Mobile', ['object-oriented', 'client-optimised'], 'The language behind Flutter user interfaces.', "void main() {\n  print('Hello, World!');\n}\n",
  'class extends implements with new final const var if else for while do switch case break continue return try catch finally throw import async await', { line: ['//'], block: [['/*', '*/']], quotes: ['"', "'"], types: ['int', 'double', 'bool', 'String', 'void', 'List', 'Map'] });
L('typescript', 'TypeScript', 2012, 'Anders Hejlsberg (Microsoft)', 'Web & Mobile', ['multi-paradigm'], 'JavaScript with static types that compile away.', 'const greet = (name: string): string => `Hello, ${name}!`;\nconsole.log(greet("World"));\n',
  'function const let var if else for while do switch case break continue return class extends implements interface type enum new this import export from async await try catch finally throw readonly', { line: ['//'], block: [['/*', '*/']], quotes: ['"', "'", '`'], types: ['string', 'number', 'boolean', 'any', 'unknown', 'void', 'never', 'object'] });
L('julia', 'Julia', 2012, 'Jeff Bezanson, Stefan Karpinski, Viral Shah and Alan Edelman', 'AI & Quantum', ['numeric', 'multiple dispatch'], 'Fast scientific computing with a high-level syntax.', 'println("Hello, World!")\n',
  'function end if elseif else for while in return struct mutable module using import begin let const macro try catch', { line: ['#'], block: [['#=', '=#']] });
L('swift', 'Swift', 2014, 'Chris Lattner and Apple', 'Web & Mobile', ['multi-paradigm', 'protocol-oriented'], 'Safe, fast and expressive; replaced Objective-C for most new Apple apps.', 'print("Hello, World!")\n',
  'func let var class struct enum protocol extension if else guard for while repeat switch case break continue return import init self nil try catch throw', { line: ['//'], block: [['/*', '*/']], types: ['Int', 'Double', 'Float', 'Bool', 'String', 'Character', 'Array', 'Dictionary', 'Void'] });
