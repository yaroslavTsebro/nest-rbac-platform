import { Injectable } from '@nestjs/common';
import {
  Ability,
  AbilityBuilder,
  AbilityClass,
  ExtractSubjectType,
  InferSubjects
} from '@casl/ability';
import { User, Post, Role } from '@prisma/client';

export enum Action {
  Manage = 'manage',
  Create = 'create',
  Read = 'read',
  Update = 'update',
  Delete = 'delete',
  ReadSensitive = 'read-sensitive',
}

export type Subjects = InferSubjects<User | Post> | 'User' | 'Post' | 'all';

export type AppAbility = Ability<[Action, Subjects]>;

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: User) {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(
      Ability as AbilityClass<AppAbility>,
    );

    if (user.role === Role.ADMIN) {
      can(Action.Manage, 'all');
      return build({
        detectSubjectType: (item) =>
          item.constructor.name as ExtractSubjectType<Subjects>,
      });
    }

    if (user.role === Role.MODERATOR) {
      can(Action.Read, 'User' as const);
      can(Action.Update, 'User' as const, { id: user.id });
      can(Action.ReadSensitive, 'User' as const, { id: user.id });

      can(Action.Read, 'Post' as const);
      can(Action.Create, 'Post' as const);
      can(Action.Update, 'Post' as const, { authorId: user.id });
      can(Action.Update, 'Post' as const, { status: 'PUBLISHED' });
      can(Action.Delete, 'Post' as const, { status: 'DRAFT' });
      can(Action.Delete, 'Post' as const, { authorId: user.id });
    }

    if (user.role === Role.USER) {
      can(Action.Read, 'User' as const);
      can(Action.Update, 'User' as const, { id: user.id });
      can(Action.ReadSensitive, 'User' as const, { id: user.id });
      cannot(Action.Delete, 'User' as const);

      can(Action.Read, 'Post' as const, { isPublic: true });
      can(Action.Read, 'Post' as const, { authorId: user.id });
      can(Action.Create, 'Post' as const);
      can(Action.Update, 'Post' as const, { authorId: user.id });
      can(Action.Delete, 'Post' as const, { authorId: user.id });
    }

    return build({
      detectSubjectType: (item) =>
        item.constructor.name as ExtractSubjectType<Subjects>,
    });
  }

  getAccessibleFields(ability: AppAbility, action: Action, subject: User | Post): string[] {
    const isAdmin = ability.can(Action.Manage, 'all');

    if (subject.constructor?.name === 'User' || 'email' in subject) {
      const baseFields = ['id', 'email', 'username', 'role', 'createdAt'];

      if (isAdmin) {
        return [...baseFields, 'vaultId', 'refreshToken', 'isActive', 'updatedAt'];
      }

      if (ability.can(Action.ReadSensitive, subject)) {
        return [...baseFields, 'isActive', 'updatedAt'];
      }

      return baseFields;
    }

    if (subject.constructor?.name === 'Post' || 'title' in subject) {
      const baseFields = ['id', 'title', 'content', 'authorId', 'createdAt', 'publishedAt'];

      if (isAdmin) {
        return [...baseFields, 'status', 'viewCount', 'isPublic', 'updatedAt'];
      }

      if (ability.can(Action.Update, subject)) {
        return [...baseFields, 'status', 'isPublic', 'updatedAt'];
      }

      return baseFields;
    }

    return [];
  }

  filterFields<T extends Record<string, unknown>>(
    ability: AppAbility,
    action: Action,
    subject: User | Post,
    data: T,
  ): Partial<T> {
    const accessibleFields = this.getAccessibleFields(ability, action, subject);

    if (accessibleFields.length === 0) {
      return data;
    }

    const filtered = {} as Partial<T>;
    for (const field of accessibleFields) {
      if (field in data) {
        filtered[field as keyof T] = data[field as keyof T];
      }
    }

    return filtered;
  }
}
