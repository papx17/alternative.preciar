import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  FacebookOAuthGuard,
  GithubOAuthGuard,
  GoogleOAuthGuard,
} from './guards/oauth.guards';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';
import { OAuthStateService } from './oauth-state.service';
import { FacebookStrategy } from './strategies/facebook.strategy';
import { GithubStrategy } from './strategies/github.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const expiresIn =
          configService.get<string>('JWT_EXPIRES_IN') || '7d';
        return {
          secret:
            configService.get<string>('JWT_SECRET') ||
            'preciar-dev-jwt-secret-change-in-production',
          signOptions: {
            expiresIn: expiresIn as unknown as number,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    OAuthStateService,
    JwtStrategy,
    GoogleStrategy,
    GithubStrategy,
    FacebookStrategy,
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    GoogleOAuthGuard,
    GithubOAuthGuard,
    FacebookOAuthGuard,
  ],
  exports: [AuthService, JwtAuthGuard, OptionalJwtAuthGuard, JwtModule],
})
export class AuthModule {}
