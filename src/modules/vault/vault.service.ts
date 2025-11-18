import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import vault from 'node-vault';

export interface VaultUserData extends Record<string, unknown> {
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  metadata?: Record<string, unknown>;
}

interface VaultClient {
  health(): Promise<{ initialized: boolean }>;
  write(path: string, data: { data: Record<string, unknown> }): Promise<void>;
  read(path: string): Promise<{ data: { data: VaultUserData } }>;
  delete(path: string): Promise<void>;
}

interface VaultError extends Error {
  response?: {
    statusCode: number;
  };
}

@Injectable()
export class VaultService implements OnModuleInit {
  private readonly logger = new Logger(VaultService.name);
  private client!: VaultClient;
  private readonly basePath: string;

  constructor(private configService: ConfigService) {
    this.basePath = this.configService.get<string>('VAULT_SECRET_PATH', 'secret/data/users');
  }

  async onModuleInit(): Promise<void> {
    try {
      this.client = vault({
        apiVersion: 'v1',
        endpoint: this.configService.get<string>('VAULT_ADDR', 'http://localhost:8200'),
        token: this.configService.get<string>('VAULT_TOKEN', 'root-token'),
      }) as VaultClient;

      const health = await this.client.health();
      this.logger.log(`Vault connected successfully. Status: ${health.initialized ? 'initialized' : 'not initialized'}`);
    } catch (error) {
      this.logger.error('Failed to connect to Vault', error);
      throw error;
    }
  }

  async storeUserData(userId: string, data: VaultUserData): Promise<string> {
    try {
      const path = `${this.basePath}/${userId}`;

      await this.client.write(path, {
        data: {
          ...data,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });

      this.logger.log(`User data stored in Vault for user: ${userId}`);
      return userId;
    } catch (error) {
      this.logger.error(`Failed to store user data for ${userId}`, error);
      throw error;
    }
  }

  async getUserData(vaultId: string): Promise<VaultUserData | null> {
    try {
      const path = `${this.basePath}/${vaultId}`;
      const result = await this.client.read(path);

      if (!result?.data?.data) {
        return null;
      }

      return result.data.data as VaultUserData;
    } catch (error) {
      const vaultError = error as VaultError;
      if (vaultError?.response?.statusCode === 404) {
        this.logger.warn(`User data not found in Vault: ${vaultId}`);
        return null;
      }
      this.logger.error(`Failed to retrieve user data for ${vaultId}`, error);
      throw error;
    }
  }

  async updateUserData(vaultId: string, data: Partial<VaultUserData>): Promise<void> {
    try {
      const path = `${this.basePath}/${vaultId}`;

      const existingData = await this.getUserData(vaultId);
      if (!existingData) {
        throw new Error(`User data not found in Vault: ${vaultId}`);
      }

      await this.client.write(path, {
        data: {
          ...existingData,
          ...data,
          updatedAt: new Date().toISOString(),
        },
      });

      this.logger.log(`User data updated in Vault for: ${vaultId}`);
    } catch (error) {
      this.logger.error(`Failed to update user data for ${vaultId}`, error);
      throw error;
    }
  }

  async deleteUserData(vaultId: string): Promise<void> {
    try {
      const path = `${this.basePath}/${vaultId}`;
      await this.client.delete(path);
      this.logger.log(`User data deleted from Vault for: ${vaultId}`);
    } catch (error) {
      const vaultError = error as VaultError;
      if (vaultError?.response?.statusCode === 404) {
        this.logger.warn(`User data not found in Vault: ${vaultId}`);
        return;
      }
      this.logger.error(`Failed to delete user data for ${vaultId}`, error);
      throw error;
    }
  }

  async storeSecret(path: string, data: Record<string, unknown>): Promise<void> {
    try {
      await this.client.write(`secret/data/${path}`, { data });
      this.logger.log(`Secret stored at: ${path}`);
    } catch (error) {
      this.logger.error(`Failed to store secret at ${path}`, error);
      throw error;
    }
  }

  async getSecret(path: string): Promise<Record<string, unknown> | null> {
    try {
      const result = await this.client.read(`secret/data/${path}`);
      return (result?.data?.data as Record<string, unknown>) || null;
    } catch (error) {
      const vaultError = error as VaultError;
      if (vaultError?.response?.statusCode === 404) {
        return null;
      }
      this.logger.error(`Failed to retrieve secret from ${path}`, error);
      throw error;
    }
  }

  async getHealth(): Promise<{ initialized: boolean }> {
    try {
      return await this.client.health();
    } catch (error) {
      this.logger.error('Failed to get Vault health', error);
      throw error;
    }
  }
}
