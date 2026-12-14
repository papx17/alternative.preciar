import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserProfile } from '../auth.types';

export const CurrentUser = createParamDecorator(
  (key: keyof UserProfile | undefined, ctx: ExecutionContext) => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user?: UserProfile | null }>();
    const user = request.user ?? null;

    if (!user) {
      return null;
    }

    return key ? user[key] : user;
  },
);
