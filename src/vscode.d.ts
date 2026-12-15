/** Minimal ambient typings for the VS Code-compatible API subset used by the extension. */
declare module 'vscode' {
  export interface Disposable {
    dispose(): unknown
  }

  export interface Uri {
    toString(): string
  }

  export namespace Uri {
    function parse(value: string): Uri
  }

  export interface ExtensionContext {
    subscriptions: Disposable[]
    asAbsolutePath(relativePath: string): string
  }

  export interface OutputChannel extends Disposable {
    appendLine(value: string): void
    show(preserveFocus?: boolean): void
  }

  export interface QuickPickItem {
    label: string
    description?: string
    detail?: string
    picked?: boolean
  }

  export interface QuickPickOptions {
    canPickMany?: boolean
    placeHolder?: string
    title?: string
    ignoreFocusOut?: boolean
  }

  export interface InputBoxOptions {
    prompt?: string
    placeHolder?: string
    password?: boolean
    ignoreFocusOut?: boolean
    validateInput?: (value: string) => string | undefined
  }

  export interface MessageOptions {
    modal?: boolean
    detail?: string
  }

  export interface Command {
    command: string
    title: string
    arguments?: unknown[]
  }

  export enum StatusBarAlignment {
    Left = 1,
    Right = 2,
  }

  export enum TreeItemCollapsibleState {
    None = 0,
    Collapsed = 1,
    Expanded = 2,
  }

  export class TreeItem {
    label: string
    description?: string
    tooltip?: string
    command?: Command
    collapsibleState?: TreeItemCollapsibleState
    constructor(label: string, collapsibleState?: TreeItemCollapsibleState)
  }

  export interface TreeDataProvider<T> {
    onDidChangeTreeData?: (listener: (element: T | undefined) => void) => Disposable
    getTreeItem(element: T): TreeItem
    getChildren(element?: T): T[] | undefined | null
  }

  export interface TreeView<T> extends Disposable {
    readonly visible: boolean
  }

  export interface StatusBarItem extends Disposable {
    text: string
    tooltip?: string
    command?: string
    show(): void
    hide(): void
  }

  export namespace window {
    function createOutputChannel(name: string): OutputChannel
    function showInformationMessage(message: string, ...items: string[]): Promise<string | undefined>
    function showInformationMessage(message: string, options: MessageOptions, ...items: string[]): Promise<string | undefined>
    function showWarningMessage(message: string, ...items: string[]): Promise<string | undefined>
    function showWarningMessage(message: string, options: MessageOptions, ...items: string[]): Promise<string | undefined>
    function showErrorMessage(message: string, ...items: string[]): Promise<string | undefined>
    function showQuickPick<T extends QuickPickItem>(
      items: readonly T[],
      options?: QuickPickOptions,
    ): Promise<T | T[] | undefined>
    function showInputBox(options?: InputBoxOptions): Promise<string | undefined>
    function createTreeView<T>(viewId: string, options: { treeDataProvider: TreeDataProvider<T> }): TreeView<T>
    function createStatusBarItem(alignment?: StatusBarAlignment, priority?: number): StatusBarItem
  }

  export namespace commands {
    function registerCommand(command: string, callback: (...args: any[]) => any): Disposable
    function executeCommand(command: string, ...args: unknown[]): Promise<unknown>
  }

  export namespace env {
    function openExternal(uri: Uri): Promise<boolean>
    const clipboard: {
      writeText(value: string): Promise<void>
    }
  }

  export namespace workspace {
    function getConfiguration(section?: string): {
      get<T>(key: string, defaultValue: T): T
    }
  }
}
