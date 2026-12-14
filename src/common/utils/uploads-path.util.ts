import * as fs from 'fs';
import * as path from 'path';

export function resolveUploadsDir(): string {
  const customDir = process.env.UPLOAD_DIR?.trim();
  if (customDir) {
    return path.resolve(customDir);
  }

  const cwd = process.cwd();
  const hasPackageJson = fs.existsSync(path.join(cwd, 'package.json'));
  if (
    !hasPackageJson &&
    fs.existsSync(path.join(cwd, '..', 'package.json'))
  ) {
    return path.resolve(cwd, '..', 'uploads');
  }

  return path.resolve(cwd, 'uploads');
}
