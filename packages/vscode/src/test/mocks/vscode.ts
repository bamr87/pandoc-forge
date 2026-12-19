/**
 * A small in-memory stand-in for the `vscode` module, enough for the extension's unit tests.
 * `__mock` exposes knobs: configuration values, workspace trust, folders, and recorded messages.
 */
export class Uri {
  readonly scheme: string;
  readonly path: string;
  readonly fsPath: string;
  private readonly original?: string;
  private constructor(scheme: string, p: string, original?: string) {
    this.scheme = scheme;
    this.path = p;
    this.fsPath = p;
    this.original = original;
  }
  static file(p: string): Uri {
    return new Uri('file', p);
  }
  static parse(s: string): Uri {
    const m = /^([a-z][a-z0-9+.-]*):(.*)$/i.exec(s);
    return m ? new Uri(m[1]!, m[2]!.replace(/^\/\//, ''), s) : new Uri('file', s);
  }
  static joinPath(base: Uri, ...segments: string[]): Uri {
    return new Uri(base.scheme, [base.path.replace(/\/$/, ''), ...segments].join('/'));
  }
  with(change: { scheme?: string; path?: string }): Uri {
    return new Uri(change.scheme ?? this.scheme, change.path ?? this.path);
  }
  toString(): string {
    return this.original ?? `${this.scheme}://${this.path}`;
  }
}

export class Position {
  constructor(
    readonly line: number,
    readonly character: number,
  ) {}
}
export class Range {
  constructor(
    readonly start: Position,
    readonly end: Position,
  ) {}
}
export class Selection extends Range {
  get isEmpty(): boolean {
    return this.start.line === this.end.line && this.start.character === this.end.character;
  }
}
export enum DiagnosticSeverity {
  Error = 0,
  Warning = 1,
  Information = 2,
  Hint = 3,
}
export class Diagnostic {
  source?: string;
  code?: string;
  constructor(
    readonly range: Range,
    readonly message: string,
    readonly severity: DiagnosticSeverity = DiagnosticSeverity.Error,
  ) {}
}
export enum StatusBarAlignment {
  Left = 1,
  Right = 2,
}
export enum ProgressLocation {
  SourceControl = 1,
  Window = 10,
  Notification = 15,
}
export enum ViewColumn {
  Active = -1,
  Beside = -2,
  One = 1,
  Two = 2,
}
export enum QuickPickItemKind {
  Separator = -1,
  Default = 0,
}
export enum ConfigurationTarget {
  Global = 1,
  Workspace = 2,
  WorkspaceFolder = 3,
}
export class ThemeColor {
  constructor(readonly id: string) {}
}
export class MarkdownString {
  constructor(public value = '') {}
}
export class Disposable {
  constructor(private readonly fn?: () => void) {}
  dispose(): void {
    this.fn?.();
  }
  static from(...items: Array<{ dispose(): unknown }>): Disposable {
    return new Disposable(() => items.forEach((i) => i.dispose()));
  }
}
export class EventEmitter<T> {
  private listeners = new Set<(e: T) => unknown>();
  readonly event = (listener: (e: T) => unknown): Disposable => {
    this.listeners.add(listener);
    return new Disposable(() => this.listeners.delete(listener));
  };
  fire(e: T): void {
    for (const l of [...this.listeners]) l(e);
  }
  dispose(): void {
    this.listeners.clear();
  }
}
export class CancellationTokenSource {
  private readonly emitter = new EventEmitter<void>();
  readonly token = {
    isCancellationRequested: false,
    onCancellationRequested: this.emitter.event,
  };
  cancel(): void {
    this.token.isCancellationRequested = true;
    this.emitter.fire();
  }
  dispose(): void {
    this.emitter.dispose();
  }
}

interface MockState {
  config: Record<string, unknown>;
  trusted: boolean;
  folders: Array<{ uri: Uri; name: string; index: number }>;
  messages: Array<{ kind: 'info' | 'warn' | 'error'; message: string }>;
  messageAnswer: string | undefined;
  quickPickAnswer: unknown;
  outputs: Record<string, string[]>;
  diagnostics: Map<string, Diagnostic[]>;
  commands: Map<string, (...args: unknown[]) => unknown>;
  executed: Array<{ command: string; args: unknown[] }>;
  opened: string[];
  workspaceState: Map<string, unknown>;
  textDocuments: TextDocumentMock[];
  statusItems: Array<{ text: string; tooltip: unknown; command: string; backgroundColor: unknown; shown: boolean }>;
}

export const __mock: MockState & { reset(): void } = {
  config: {},
  trusted: true,
  folders: [],
  messages: [],
  messageAnswer: undefined,
  quickPickAnswer: undefined,
  outputs: {},
  diagnostics: new Map(),
  commands: new Map(),
  executed: [],
  opened: [],
  workspaceState: new Map(),
  textDocuments: [],
  statusItems: [],
  reset() {
    this.config = {};
    this.trusted = true;
    this.folders = [];
    this.messages = [];
    this.messageAnswer = undefined;
    this.quickPickAnswer = undefined;
    this.outputs = {};
    this.diagnostics = new Map();
    this.commands = new Map();
    this.executed = [];
    this.opened = [];
    this.workspaceState = new Map();
    this.textDocuments = [];
    this.statusItems = [];
    configEmitter.listenersReset();
  },
};

class ResettableEmitter<T> extends EventEmitter<T> {
  listenersReset(): void {
    this.dispose();
  }
}
const configEmitter = new ResettableEmitter<{ affectsConfiguration(section: string): boolean }>();
const trustEmitter = new EventEmitter<void>();
const changeDocEmitter = new EventEmitter<{ document: TextDocumentMock }>();
const saveDocEmitter = new EventEmitter<TextDocumentMock>();
const closeDocEmitter = new EventEmitter<TextDocumentMock>();

export class TextDocumentMock {
  readonly uri: Uri;
  readonly fileName: string;
  readonly isDirty = false;
  private readonly lines: string[];
  constructor(
    p: string,
    private readonly text: string,
    readonly languageId = 'markdown',
  ) {
    this.uri = Uri.file(p);
    this.fileName = p;
    this.lines = text.split('\n');
  }
  get lineCount(): number {
    return this.lines.length;
  }
  lineAt(i: number): { text: string } {
    return { text: this.lines[i] ?? '' };
  }
  getText(_range?: Range): string {
    return this.text;
  }
  async save(): Promise<boolean> {
    return true;
  }
}

export const workspace = {
  get isTrusted(): boolean {
    return __mock.trusted;
  },
  get workspaceFolders(): Array<{ uri: Uri; name: string; index: number }> | undefined {
    return __mock.folders.length ? __mock.folders : undefined;
  },
  get textDocuments(): TextDocumentMock[] {
    return __mock.textDocuments;
  },
  getConfiguration(section?: string, _scope?: unknown) {
    const prefix = section ? `${section}.` : '';
    return {
      get<T>(key: string, defaultValue?: T): T | undefined {
        const v = __mock.config[`${prefix}${key}`];
        return (v === undefined ? defaultValue : v) as T | undefined;
      },
      has(key: string): boolean {
        return `${prefix}${key}` in __mock.config;
      },
      async update(key: string, value: unknown): Promise<void> {
        __mock.config[`${prefix}${key}`] = value;
      },
    };
  },
  getWorkspaceFolder(uri: Uri): { uri: Uri; name: string; index: number } | undefined {
    return __mock.folders.find((f) => uri.fsPath.startsWith(f.uri.fsPath));
  },
  onDidChangeConfiguration: configEmitter.event,
  onDidGrantWorkspaceTrust: trustEmitter.event,
  onDidChangeTextDocument: changeDocEmitter.event,
  onDidSaveTextDocument: saveDocEmitter.event,
  onDidCloseTextDocument: closeDocEmitter.event,
  async openTextDocument(arg: Uri | { content?: string; language?: string }): Promise<TextDocumentMock> {
    if (arg instanceof Uri) return new TextDocumentMock(arg.fsPath, '');
    return new TextDocumentMock('untitled', arg.content ?? '', arg.language);
  },
  __fireConfigChange(): void {
    configEmitter.fire({ affectsConfiguration: (s: string) => s === 'pandocForge' });
  },
  __fireTrust(): void {
    trustEmitter.fire();
  },
  __fireChange(doc: TextDocumentMock): void {
    changeDocEmitter.fire({ document: doc });
  },
  __fireSave(doc: TextDocumentMock): void {
    saveDocEmitter.fire(doc);
  },
};

function record(kind: 'info' | 'warn' | 'error', message: string): Promise<string | undefined> {
  __mock.messages.push({ kind, message });
  return Promise.resolve(__mock.messageAnswer);
}

export const window = {
  activeTextEditor: undefined as undefined | { document: TextDocumentMock; selection: Selection },
  showInformationMessage: (m: string, ..._rest: unknown[]) => record('info', m),
  showWarningMessage: (m: string, ..._rest: unknown[]) => record('warn', m),
  showErrorMessage: (m: string, ..._rest: unknown[]) => record('error', m),
  async showQuickPick(items: unknown[] | Promise<unknown[]>, _opts?: unknown): Promise<unknown> {
    await items;
    return __mock.quickPickAnswer;
  },
  async showSaveDialog(): Promise<Uri | undefined> {
    return undefined;
  },
  async showOpenDialog(): Promise<Uri[] | undefined> {
    return undefined;
  },
  setStatusBarMessage(_m: string, _t?: number): Disposable {
    return new Disposable();
  },
  createOutputChannel(name: string) {
    __mock.outputs[name] = [];
    return {
      name,
      appendLine(line: string): void {
        __mock.outputs[name]!.push(line);
      },
      append(text: string): void {
        __mock.outputs[name]!.push(text);
      },
      show(): void {},
      clear(): void {
        __mock.outputs[name] = [];
      },
      dispose(): void {},
    };
  },
  createStatusBarItem(_id?: unknown, _align?: unknown, _priority?: unknown) {
    const item = {
      text: '',
      tooltip: '' as unknown,
      command: '',
      name: '',
      backgroundColor: undefined as unknown,
      shown: false,
      show(): void {
        item.shown = true;
      },
      hide(): void {
        item.shown = false;
      },
      dispose(): void {},
    };
    __mock.statusItems.push(item);
    return item;
  },
  async withProgress<T>(_opts: unknown, task: (progress: { report(v: unknown): void }, token: CancellationTokenSource['token']) => Promise<T>): Promise<T> {
    const cts = new CancellationTokenSource();
    return task({ report(): void {} }, cts.token);
  },
  createWebviewPanel(_type: string, title: string, _col: unknown, _opts: unknown) {
    const disposeEmitter = new EventEmitter<void>();
    const panel = {
      title,
      webview: {
        html: '',
        cspSource: 'vscode-webview://test',
        asWebviewUri(u: Uri): Uri {
          return Uri.parse(`vscode-webview://test${u.path}`);
        },
      },
      reveal(): void {},
      onDidDispose: disposeEmitter.event,
      dispose(): void {
        disposeEmitter.fire();
      },
    };
    return panel;
  },
  async showTextDocument(doc: TextDocumentMock): Promise<void> {
    __mock.opened.push(doc.fileName);
  },
};

export const languages = {
  createDiagnosticCollection(_name: string) {
    return {
      set(uri: Uri, diags: Diagnostic[]): void {
        __mock.diagnostics.set(uri.toString(), diags);
      },
      delete(uri: Uri): void {
        __mock.diagnostics.delete(uri.toString());
      },
      clear(): void {
        __mock.diagnostics.clear();
      },
      dispose(): void {},
    };
  },
};

export const commands = {
  registerCommand(id: string, fn: (...args: unknown[]) => unknown): Disposable {
    __mock.commands.set(id, fn);
    return new Disposable(() => __mock.commands.delete(id));
  },
  async executeCommand(command: string, ...args: unknown[]): Promise<unknown> {
    __mock.executed.push({ command, args });
    const fn = __mock.commands.get(command);
    return fn ? fn(...args) : undefined;
  },
};

export const env = {
  async openExternal(uri: Uri): Promise<boolean> {
    __mock.opened.push(uri.toString());
    return true;
  },
};

/** A minimal ExtensionContext. */
export function makeContext(extensionPath: string): {
  subscriptions: Array<{ dispose(): unknown }>;
  extensionPath: string;
  extensionUri: Uri;
  workspaceState: { get<T>(k: string): T | undefined; update(k: string, v: unknown): Promise<void> };
} {
  return {
    subscriptions: [],
    extensionPath,
    extensionUri: Uri.file(extensionPath),
    workspaceState: {
      get<T>(k: string): T | undefined {
        return __mock.workspaceState.get(k) as T | undefined;
      },
      async update(k: string, v: unknown): Promise<void> {
        if (v === undefined) __mock.workspaceState.delete(k);
        else __mock.workspaceState.set(k, v);
      },
    },
  };
}
