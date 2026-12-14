import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChatService, CreateConversationDto, SendChatMessageDto } from './chat.service';

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  listConversations(
    @CurrentUser() user: UserProfile,
    @Query('role') role?: string,
  ) {
    return this.chatService.listConversations(user.id, role);
  }

  @Post('conversations')
  createConversation(
    @CurrentUser() user: UserProfile,
    @Body() dto: CreateConversationDto,
  ) {
    return this.chatService.createOrGetConversation(user.id, dto);
  }

  @Get('conversations/:id/messages')
  getMessages(
    @CurrentUser() user: UserProfile,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.chatService.getMessages(user.id, id);
  }

  @Post('conversations/:id/messages')
  sendMessage(
    @CurrentUser() user: UserProfile,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendMessage(user.id, id, dto);
  }
}
