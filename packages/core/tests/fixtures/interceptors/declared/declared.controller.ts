import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { PagedInterceptor } from './declared-only';

@Controller('declared')
@UseInterceptors(PagedInterceptor)
export class DeclaredController {
  @Get()
  list() {
    return [1];
  }

  @Get(':id')
  @UseInterceptors(PagedInterceptor)
  findOne() {
    return 1;
  }
}
