# NileML for VS Code

Syntax highlighting, code snippets, live error diagnostics, and one-click execution for **NileML (`.nml`)** files inside Visual Studio Code.

## Features

- **Syntax highlighting** for comments (`//`, `/* */`), `let`, `const`, `fn`, `return`, `say`, `repeat`, `while`, `for`, `if`/`else if`/`else`, `end`, `break`, `continue`, booleans, arrays, built-in functions, numbers, strings, and operators.
- **Language configuration** for auto-closing brackets/quotes, comment toggling, folding, and smart indentation.
- **Snippets** for `say`, `let`, `const`, `fn`, `for`, `while`, `repeat`, and `ifelse`.
- **Run Current File** command (`Ctrl+Alt+N` / `Cmd+Alt+N` or the Play button in the editor title bar) that runs your `.nml` file directly inside the **NileML** Output panel.
- **Live diagnostics** highlighting syntax errors as you type.

## Install Locally

### Option 1: Copy directly into VS Code (fastest)

1. Unzip this folder so it is named `nileml-language`.
2. Move it into your VS Code extensions directory:
   - **macOS / Linux:** `~/.vscode/extensions/nileml-language`
   - **Windows:** `%USERPROFILE%\.vscode\extensions\nileml-language`
3. Restart VS Code and open any `.nml` file.

### Option 2: Package as a `.vsix` file

```bash
cd nileml-language
npx @vscode/vsce package
code --install-extension nileml-language-1.0.0.vsix
```
