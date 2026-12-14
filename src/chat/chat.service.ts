import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ChatSenderRole } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class CreateConversationDto {
  @IsUUID()
  businessId!: string;

  @IsOptional()
  @IsUUID()
  productId?: string;
}

export class SendChatMessageDto {
  @IsString()
  @MaxLength(1000)
  body!: string;

  @IsOptional()
  @IsEnum(ChatSenderRole)
  senderRole?: ChatSenderRole;
}

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async listConversations(userId: string, role?: string) {
    const owned = await this.prisma.business.findFirst({
      where: { ownerId: userId },
      select: { id: true, name: true },
    });

    const asBusiness = role === 'business' && owned;

    const conversations = await this.prisma.chatConversation.findMany({
      where: asBusiness ? { businessId: owned.id } : { customerId: userId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        business: {
          select: { id: true, name: true, city: true, avatarUrl: true, isVerified: true, hasDelivery: true, freeDeliveryAlways: true, freeDeliveryThreshold: true },
        },
        customer: {
          select: { id: true, displayName: true, initials: true, avatarUrl: true },
        },
        product: {
          select: { id: true, name: true, imageUrl: true },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return {
      ownedBusinessId: owned?.id ?? null,
      ownedBusinessName: owned?.name ?? null,
      conversations: conversations.map((c) => ({
        id: c.id,
        businessId: c.businessId,
        customerId: c.customerId,
        productId: c.productId,
        lastMessageAt: c.lastMessageAt,
        business: c.business,
        customer: c.customer,
        product: c.product,
        lastMessage: c.messages[0] ?? null,
      })),
    };
  }

  async createOrGetConversation(userId: string, dto: CreateConversationDto) {
    const business = await this.prisma.business.findUnique({ where: { id: dto.businessId } });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const existing = await this.prisma.chatConversation.findUnique({
      where: {
        businessId_customerId: {
          businessId: dto.businessId,
          customerId: userId,
        },
      },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.chatConversation.create({
      data: {
        businessId: dto.businessId,
        customerId: userId,
        productId: dto.productId ?? null,
      },
    });
  }

  async getMessages(userId: string, conversationId: string) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id: conversationId },
      include: {
        business: {
          select: { id: true, name: true, city: true, ownerId: true, avatarUrl: true, freeDeliveryThreshold: true, hasDelivery: true },
        },
        customer: {
          select: { id: true, displayName: true, initials: true, avatarUrl: true },
        },
        product: {
          select: { id: true, name: true, imageUrl: true },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const isOwner = conversation.business.ownerId === userId;
    const isCustomer = conversation.customerId === userId;
    if (!isOwner && !isCustomer) {
      throw new ForbiddenException('You do not have access to this conversation');
    }

    return conversation;
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    dto: SendChatMessageDto,
  ) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id: conversationId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const isOwner = conversation.business.ownerId === userId;
    const isCustomer = conversation.customerId === userId;
    if (!isOwner && !isCustomer) {
      throw new ForbiddenException('You do not have access to this conversation');
    }

    const role =
      dto.senderRole && isOwner
        ? dto.senderRole
        : isOwner
          ? ChatSenderRole.BUSINESS
          : ChatSenderRole.CUSTOMER;

    return this.prisma.$transaction(async (tx) => {
      const msg = await tx.chatMessage.create({
        data: {
          conversationId,
          senderId: userId,
          senderRole: role,
          body: dto.body.trim(),
          isRead: false,
        },
      });
      await tx.chatConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      });
      return msg;
    });
  }
}
