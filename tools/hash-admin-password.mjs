import { randomBytes, scrypt } from 'node:crypto';
import { emitKeypressEvents } from 'node:readline';

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  process.stderr.write('Use an interactive terminal. Password arguments and piped input are not accepted.\n');
  process.exitCode = 1;
} else if (process.argv.length !== 2) {
  process.stderr.write('Do not supply passwords as arguments.\n');
  process.exitCode = 1;
} else {
  emitKeypressEvents(process.stdin);
  const previousRaw = process.stdin.isRaw;
  process.stdin.setRawMode(true);
  process.stdin.resume();
  let password = '';
  const restore = () => { process.stdin.setRawMode(previousRaw); process.stdin.pause(); process.stdin.removeListener('keypress', onKey); };
  const interrupt = () => { restore(); password = ''; process.stderr.write('\nCancelled.\n'); process.exitCode = 1; };
  process.once('SIGTERM', interrupt);
  process.once('SIGINT', interrupt);
  async function onKey(text, key) {
    if (key?.ctrl && key.name === 'c') { interrupt(); return; }
    if (key?.name === 'return') {
      restore();
      process.removeListener('SIGTERM', interrupt);
      process.removeListener('SIGINT', interrupt);
      process.stderr.write('\n');
      if (password.length < 12 || password.length > 128) { password = ''; process.stderr.write('Use a passphrase of 12–128 characters.\n'); process.exitCode = 1; return; }
      const salt = randomBytes(16);
      const input = password; password = '';
      scrypt(input, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, derived) => {
        if (error) { process.stderr.write('Password hashing failed.\n'); process.exitCode = 1; return; }
        process.stdout.write(`scrypt$32768$8$3$${salt.toString('base64url')}$${derived.toString('base64url')}\n`);
      });
      return;
    }
    if (key?.name === 'backspace') { password = password.slice(0, -1); return; }
    if (text && !key?.ctrl && !key?.meta && !/[\x00-\x1f\x7f]/.test(text)) password += text;
    if (password.length > 128) { restore(); password = ''; process.stderr.write('\nMaximum password length exceeded.\n'); process.exitCode = 1; }
  }
  process.stderr.write('Administrator passphrase (hidden): ');
  process.stdin.on('keypress', onKey);
}
