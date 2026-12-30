'use strict';

const path = require('path');
const { segments, gitCall } = require('./shell');

const REGENERABLE = new Set(['node_modules', 'dist', 'build', 'coverage', '.next']);
const WRAPPER_OPTIONS_WITH_VALUE = {
  sudo: ['-u', '-g'],
  env: ['-u'],
  time: [],
  nohup: [],
  command: [],
  exec: [],
  xargs: ['-n', '-I', '-L', '-P'],
};
const SHELLS = new Set(['sh', 'bash', 'zsh']);
const DATABASE_CLIENTS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'sqlcmd']);
const ARTISAN_RESETS = new Set(['migrate:fresh', 'migrate:refresh', 'migrate:reset', 'db:wipe']);

function unwrap(words) {
  let index = 0;
  while (index < words.length) {
    const name = path.basename(words[index]);
    if (/^\w+=/.test(words[index]) || words[index] === '{') {
      index += 1;
    } else if (name === 'dev-flow-run' && words[index + 2] === '--') {
      index += 3;
    } else if (Object.hasOwn(WRAPPER_OPTIONS_WITH_VALUE, name)) {
      index += 1;
      while (index < words.length && words[index].startsWith('-')) {
        index += WRAPPER_OPTIONS_WITH_VALUE[name].includes(words[index]) ? 2 : 1;
      }
    } else {
      break;
    }
  }
  return words.slice(index);
}

function hasFlag(args, letters, ...names) {
  return args.some((arg) => names.includes(arg) || new RegExp(`^-[a-zA-Z]*[${letters}]`).test(arg));
}

function argumentsAfter(words, tool) {
  const index = words.findIndex((word) => tool.test(word));
  return index < 0 ? [] : words.slice(index + 1);
}

function removal(words) {
  const args = words.slice(1);
  if (path.basename(words[0]) !== 'rm' || !hasFlag(args, 'rR', '--recursive')) return undefined;
  const targets = args.filter((arg) => !arg.startsWith('-'));
  if (targets.length > 0 && targets.every((target) => REGENERABLE.has(path.basename(target)))) return undefined;
  return `deletes ${targets.join(', ') || 'files'} and everything inside`;
}

function gitLoss(words) {
  const { subcommand, args } = gitCall(words) || {};
  if (subcommand === 'reset' && args.includes('--hard')) return 'discards uncommitted changes (git reset --hard)';
  if (subcommand === 'clean' && hasFlag(args, 'f', '--force') && !hasFlag(args, 'n', '--dry-run')) {
    return 'deletes untracked files (git clean)';
  }
  if (subcommand === 'branch') {
    const forced = hasFlag(args, 'f', '--force') && hasFlag(args, 'd', '--delete');
    if (hasFlag(args, 'D') || forced) return 'deletes a branch even if it is not merged (git branch -D)';
  }
  if (subcommand === 'stash' && (args[0] === 'drop' || args[0] === 'clear')) {
    return `deletes stashed changes (git stash ${args[0]})`;
  }
  return undefined;
}

function databaseReset(words) {
  const artisan = argumentsAfter(words, /(^|\/)(artisan|sail)$/);
  const reset = artisan.find((word) => ARTISAN_RESETS.has(word));
  const testing =
    artisan.includes('--env=testing') || (artisan.includes('--env') && artisan[artisan.indexOf('--env') + 1] === 'testing');
  if (reset && !testing) return `erases database tables (${reset})`;
  const prisma = argumentsAfter(words, /(^|\/)prisma$/);
  if (prisma[0] === 'migrate' && prisma[1] === 'reset') return 'erases the database (prisma migrate reset)';
  const rails = argumentsAfter(words, /(^|\/)(rails|rake)$/).find((word) => /^db:(drop|reset)$/.test(word));
  if (rails) return `erases the database (${rails})`;
  if (argumentsAfter(words, /(^|\/)manage\.py$/)[0] === 'flush') return 'erases all data (manage.py flush)';
  return undefined;
}

function infrastructureLoss(words) {
  const name = path.basename(words[0]);
  const args = words.slice(1);
  if (name === 'terraform' && args.includes('destroy')) return 'destroys infrastructure (terraform destroy)';
  if (name !== 'docker' && name !== 'docker-compose') return undefined;
  const composed = name === 'docker-compose' || args.includes('compose');
  if (composed && hasFlag(argumentsAfter(args, /^down$/), 'v', '--volumes')) {
    return 'deletes container volumes and their data (docker compose down -v)';
  }
  if (args[0] === 'volume' && args[1] === 'rm') return 'deletes a volume and its data (docker volume rm)';
  if (args[0] === 'system' && args[1] === 'prune') return 'deletes unused containers and images (docker system prune)';
  return undefined;
}

function sqlLoss(command) {
  if (/\bdrop\s+\w/i.test(command)) return 'runs a SQL DROP';
  if (/\btruncate\s+["`\w]/i.test(command)) return 'runs a SQL TRUNCATE';
  const deletes = command.match(/\bdelete\s+from\b[^;]*/gi) || [];
  return deletes.some((statement) => !/\bwhere\b/i.test(statement)) ? 'runs a SQL DELETE without WHERE' : undefined;
}

function destructiveActions(command) {
  const actions = [];
  const all = segments(command);
  for (const words of all.map(unwrap).filter((entry) => entry.length > 0)) {
    const name = path.basename(words[0]);
    if (SHELLS.has(name) && words.includes('-c')) {
      actions.push(...destructiveActions(words[words.indexOf('-c') + 1] || ''));
      continue;
    }
    const nested = name === 'find' ? argumentsAfter(words, /^-exec(dir)?$/) : [];
    actions.push(
      removal(nested.length > 0 ? nested : words),
      gitLoss(words),
      databaseReset(words),
      infrastructureLoss(words),
    );
  }
  if (all.some((words) => words.some((word) => DATABASE_CLIENTS.has(path.basename(word))))) {
    actions.push(sqlLoss(command));
  }
  return [...new Set(actions.filter(Boolean))];
}

module.exports = { destructiveActions };
