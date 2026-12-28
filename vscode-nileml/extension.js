'use strict';

const vscode = require('vscode');
const { runMyLang, tokenize, parse } = require('./nileml-runtime');

/** @type {vscode.OutputChannel | undefined} */
let outputChannel;

/** @type {vscode.DiagnosticCollection | undefined} */
let diagnostics;

function updateDiagnostics(doc) {
  if (!diagnostics || doc.languageId !== 'nileml') return;
  const source = doc.getText();
  try {
    const tokens = tokenize(source);
    parse(tokens, source);
    diagnostics.set(doc.uri, []);
  } catch (err) {
    const line = Math.max(0, (err.line || 1) - 1);
    const col = Math.max(0, (err.column || 1) - 1);
    const lineText = line < doc.lineCount ? doc.lineAt(line).text : '';
    const endCol = Math.max(col + 1, lineText.length);
    const range = new vscode.Range(line, col, line, endCol);
    const message = err.hint ? `${err.message} (${err.hint})` : err.message || 'Syntax error';
    const diag = new vscode.Diagnostic(range, message, vscode.DiagnosticSeverity.Error);
    diag.source = 'NileML';
    diagnostics.set(doc.uri, [diag]);
  }
}

function runActiveFile() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('Open a .nml file to run it with NileML.');
    return;
  }

  const doc = editor.document;
  if (!outputChannel) {
    outputChannel = vscode.window.createOutputChannel('NileML');
  }

  outputChannel.clear();
  outputChannel.show(true);

  const fileName = doc.fileName.split(/[\\/]/).pop() || 'program.nml';
  outputChannel.appendLine(`> Running ${fileName}...`);
  outputChannel.appendLine('');

  const result = runMyLang(doc.getText());

  if (result.output.length > 0) {
    for (const line of result.output) {
      outputChannel.appendLine(line);
    }
  }

  if (!result.ok && result.error) {
    const err = result.error;
    const line = Math.max(0, err.line - 1);
    const col = Math.max(0, err.column - 1);
    const endCol = Math.max(col + 1, (err.sourceLine || '').length);
    if (diagnostics) {
      const diag = new vscode.Diagnostic(
        new vscode.Range(line, col, line, endCol),
        `${err.message} (${err.hint})`,
        vscode.DiagnosticSeverity.Error,
      );
      diag.source = 'NileML';
      diagnostics.set(doc.uri, [diag]);
    }
    outputChannel.appendLine('');
    outputChannel.appendLine(`${err.phase} Error on line ${err.line}, col ${err.column}: ${err.message}`);
    if (err.sourceLine) {
      outputChannel.appendLine(`  ${err.sourceLine}`);
      outputChannel.appendLine(`  ${' '.repeat(Math.max(0, err.column - 1))}^`);
    }
    outputChannel.appendLine(`Tip: ${err.hint}`);
  } else {
    if (diagnostics) diagnostics.set(doc.uri, []);
    const ms = result.durationMs < 1 ? '<1 ms' : `${result.durationMs.toFixed(1)} ms`;
    outputChannel.appendLine('');
    outputChannel.appendLine(`Done — ${result.output.length} line(s) printed in ${ms}.`);
  }
}

function activate(context) {
  diagnostics = vscode.languages.createDiagnosticCollection('nileml');
  context.subscriptions.push(diagnostics);

  context.subscriptions.push(
    vscode.commands.registerCommand('nileml.runFile', runActiveFile),
  );

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(updateDiagnostics),
    vscode.workspace.onDidChangeTextDocument((event) => updateDiagnostics(event.document)),
    vscode.workspace.onDidCloseTextDocument((doc) => diagnostics.delete(doc.uri)),
  );

  for (const doc of vscode.workspace.textDocuments) {
    updateDiagnostics(doc);
  }
}

function deactivate() {
  if (outputChannel) outputChannel.dispose();
  if (diagnostics) diagnostics.dispose();
}

module.exports = { activate, deactivate };
