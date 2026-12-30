'use strict';

const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
const HEREDOC = /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??\s*\2(?=\n|$)/g;

function segments(command) {
  const found = [];
  let words = [];
  let word;
  let quote = '';
  let redirecting = false;
  const endWord = () => {
    if (word === undefined) return;
    if (!redirecting) words.push(word);
    redirecting = false;
    word = undefined;
  };
  const endSegment = () => {
    endWord();
    redirecting = false;
    if (words.length > 0) found.push(words);
    words = [];
  };
  const text = command.replace(HEREDOC, '$3');
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '\\' && quote !== "'") {
      index += 1;
      if (text[index] !== '\n') word = (word ?? '') + (text[index] ?? '');
    } else if (quote) {
      if (char === quote) quote = '';
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word ??= '';
    } else if (char === '<' || char === '>') {
      if (/^\d+$/.test(word ?? '')) word = undefined;
      endWord();
      redirecting = true;
      while (/[<>&|]/.test(text[index + 1] ?? '')) index += 1;
    } else if (/[;|&()`\n]/.test(char)) {
      endSegment();
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? '') + char;
    }
  }
  endSegment();
  return found;
}

function plainWords(command) {
  const text = command.trim();
  const doubleQuoted = text.match(/"(?:\\.|[^"\\])*"/g) || [];
  if (doubleQuoted.some((part) => /[$`]/.test(part))) return undefined;
  if (/[;|&<>(){}$`\\\n#*?~]/.test(text.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, ''))) return undefined;
  return segments(text)[0];
}

function gitCall(words) {
  let index = words.findIndex((word) => word === 'git' || word.endsWith('/git'));
  if (index < 0) return undefined;
  for (index += 1; index < words.length; index += 1) {
    if (GIT_OPTIONS_WITH_VALUE.has(words[index])) {
      index += 1;
    } else if (!words[index].startsWith('-')) {
      return { subcommand: words[index], args: words.slice(index + 1) };
    }
  }
  return undefined;
}

module.exports = { segments, plainWords, gitCall };
