import { ClassSerializerInterceptor, Controller, Get, UseInterceptors } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Controller('method-level')
export class MethodLevelController {
  @Get()
  @UseInterceptors(ClassSerializerInterceptor)
  list() {
    return [1];
  }

  @Get(':id')
  @UseInterceptors(new ClassSerializerInterceptor(new Reflector()))
  findOne() {
    return 1;
  }
}
