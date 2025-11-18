import { Request } from 'express';
import { User } from '@prisma/client';
import { AppAbility } from '../../modules/casl/casl-ability.factory';

export interface RequestWithAbility extends Request {
  user: User;
  ability: AppAbility;
}
