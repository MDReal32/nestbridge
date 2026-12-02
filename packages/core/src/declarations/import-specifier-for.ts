import { dirname, relative } from 'node:path';

const toPosixPath = (filePath: string) => filePath.replace(/\\/g, '/');

export const importSpecifierFor = (sourceFile: string, outputFilePath: string) => {
  if (
    !sourceFile.startsWith('.') &&
    !/^[A-Za-z]:[\\/]/.test(sourceFile) &&
    !sourceFile.startsWith('/')
  ) {
    return sourceFile;
  }

  const relativePath = toPosixPath(relative(dirname(outputFilePath), sourceFile));
  return relativePath.startsWith('.') ? relativePath : `./${relativePath}`;
};

export const stripDeclarationExtension = (filePath: string) => filePath.replace(/\.d\.ts$/, '');
