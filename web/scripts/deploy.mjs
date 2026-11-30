// Build rồi đẩy web/dist lên nhánh gh-pages (GitHub Pages, tên miền sunsaphia.sg55ssm.com).
// Usage (trong web/): npm run deploy
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });
const repo = execSync('git remote get-url origin', { cwd: '..' }).toString().trim();
run('npm run build', '.');
const dist = path.resolve('dist');
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
fs.rmSync(path.join(dist, '.git'), { recursive: true, force: true });
run('git init -q -b gh-pages', dist);
run('git add -A', dist);
run(`git -c user.name=deploy -c user.email=deploy@localhost commit -q -m "Deploy ${new Date().toISOString()}"`, dist);
run(`git push -f ${repo} gh-pages`, dist);
fs.rmSync(path.join(dist, '.git'), { recursive: true, force: true });
console.log('Đã đẩy lên gh-pages. GitHub Pages cập nhật sau ~1 phút.');
