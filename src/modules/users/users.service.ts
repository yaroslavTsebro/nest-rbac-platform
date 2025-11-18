import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { VaultService } from '../vault/vault.service';
import { CaslAbilityFactory, Action, AppAbility } from '../casl/casl-ability.factory';
import { UpdateUserDto } from './dto/update-user.dto';
import { User, Role } from '@prisma/client';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private vault: VaultService,
    private caslAbilityFactory: CaslAbilityFactory,
  ) {}

  async findAll(currentUser: User, ability: AppAbility) {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });

    // Filter fields based on permissions
    return Promise.all(
      users.map(async (user) => {
        const filteredUser = this.caslAbilityFactory.filterFields(
          ability,
          Action.Read,
          user,
          user,
        );

        // Include vault data only if user can read sensitive data
        if (ability.can(Action.ReadSensitive, user) && user.vaultId) {
          const vaultData = await this.vault.getUserData(user.vaultId);
          if (vaultData) {
            return {
              ...filteredUser,
              firstName: vaultData.firstName,
              lastName: vaultData.lastName,
              phone: vaultData.phone,
            };
          }
        }

        return filteredUser;
      }),
    );
  }

  async findOne(id: string, currentUser: User, ability: AppAbility) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Check read permission
    if (!ability.can(Action.Read, user)) {
      throw new ForbiddenException('Cannot read this user');
    }

    // Filter fields based on permissions
    const filteredUser = this.caslAbilityFactory.filterFields(
      ability,
      Action.Read,
      user,
      user,
    );

    // Include vault data only if user can read sensitive data
    if (ability.can(Action.ReadSensitive, user) && user.vaultId) {
      const vaultData = await this.vault.getUserData(user.vaultId);
      if (vaultData) {
        return {
          ...filteredUser,
          firstName: vaultData.firstName,
          lastName: vaultData.lastName,
          phone: vaultData.phone,
        };
      }
    }

    return filteredUser;
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    currentUser: User,
    ability: AppAbility,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Check update permission
    if (!ability.can(Action.Update, user)) {
      throw new ForbiddenException('Cannot update this user');
    }

    const { firstName, lastName, phone, role, isActive } = updateUserDto;

    // Only admins can change role and isActive
    if ((role || isActive !== undefined) && currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can change role or account status');
    }

    // Update vault data if provided
    if ((firstName || lastName || phone) && user.vaultId) {
      await this.vault.updateUserData(user.vaultId, {
        firstName,
        lastName,
        phone,
      });
    }

    // Update database fields
    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        ...(role && { role }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    this.logger.log(`User updated: ${updatedUser.username} by ${currentUser.username}`);

    // Return filtered user
    const filteredUser = this.caslAbilityFactory.filterFields(
      ability,
      Action.Read,
      updatedUser,
      updatedUser,
    );

    // Include updated vault data if accessible
    if (ability.can(Action.ReadSensitive, updatedUser) && updatedUser.vaultId) {
      const vaultData = await this.vault.getUserData(updatedUser.vaultId);
      if (vaultData) {
        return {
          ...filteredUser,
          firstName: vaultData.firstName,
          lastName: vaultData.lastName,
          phone: vaultData.phone,
        };
      }
    }

    return filteredUser;
  }

  async remove(id: string, currentUser: User, ability: AppAbility) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Check delete permission
    if (!ability.can(Action.Delete, user)) {
      throw new ForbiddenException('Cannot delete this user');
    }

    // Delete vault data
    if (user.vaultId) {
      await this.vault.deleteUserData(user.vaultId);
    }

    // Delete user
    await this.prisma.user.delete({ where: { id } });

    this.logger.log(`User deleted: ${user.username} by ${currentUser.username}`);

    return { message: 'User deleted successfully' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Get vault data for own profile
    const vaultData = user.vaultId ? await this.vault.getUserData(user.vaultId) : null;

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      ...(vaultData && {
        firstName: vaultData.firstName,
        lastName: vaultData.lastName,
        phone: vaultData.phone,
      }),
    };
  }
}
