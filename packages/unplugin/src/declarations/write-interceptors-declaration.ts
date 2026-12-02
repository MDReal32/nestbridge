import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { generateInterceptorsDeclaration, type InterceptorDeclaration } from '@nestbridge/core';
import { writeFileLocked } from './write-file-locked';

export const INTERCEPTORS_DECLARATION_FILE_NAME = 'interceptors.d.ts';

export const interceptorsDeclarationPath = (resolvedOutputDir: string) =>
  join(resolvedOutputDir, INTERCEPTORS_DECLARATION_FILE_NAME);

export const writeInterceptorsDeclaration = (
  resolvedOutputDir: string,
  declarations: readonly InterceptorDeclaration[],
) => {
  const outputFilePath = interceptorsDeclarationPath(resolvedOutputDir);

  if (declarations.length === 0) {
    rmSync(outputFilePath, { force: true });
    return;
  }

  mkdirSync(dirname(outputFilePath), { recursive: true });
  writeFileLocked(outputFilePath, generateInterceptorsDeclaration(declarations, outputFilePath));
};
