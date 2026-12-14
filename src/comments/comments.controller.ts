import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import {
  CommentNode,
  CommentsService,
  ToggleCommentLikeResponse,
} from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@ApiTags('Comments')
@Controller()
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get('price-reports/:id/comments')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List nested comment tree for a price report' })
  @ApiResponse({ status: 200, description: 'Nested comments tree' })
  @ApiResponse({ status: 404, description: 'Price report not found' })
  getComments(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile | null,
  ): Promise<CommentNode[]> {
    return this.commentsService.getCommentTree(id, user?.id ?? null);
  }

  @Post('price-reports/:id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a comment or nested reply on a price report' })
  @ApiResponse({ status: 201, description: 'Comment created' })
  @ApiResponse({ status: 400, description: 'Invalid comment or cross-report parent' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Price report or parent comment not found' })
  createComment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: UserProfile,
  ): Promise<CommentNode> {
    return this.commentsService.createComment(id, dto, user.id);
  }

  @Post('comments/:id/like')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle like on a comment atomically' })
  @ApiResponse({ status: 200, description: 'Updated comment like state' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Comment not found' })
  toggleLike(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
  ): Promise<ToggleCommentLikeResponse> {
    return this.commentsService.toggleLike(id, user.id);
  }
}
