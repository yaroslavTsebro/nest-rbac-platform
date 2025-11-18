import { ApiProperty } from '@nestjs/swagger';

export class AuthTokens {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}

export class AuthResponse {
  @ApiProperty()
  user: {
    id: string;
    email: string;
    username: string;
    role: string;
  };

  @ApiProperty()
  tokens: AuthTokens;
}
