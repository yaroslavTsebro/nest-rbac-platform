import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

interface PrismaLogEvent {
  message: string;
  target: string;
}

interface PrismaQueryEvent {
  query: string;
  duration: number;
  params: string;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'info' },
        { emit: 'event', level: 'warn' },
      ],
      errorFormat: 'pretty',
    });
  }

  async onModuleInit(): Promise<void> {
    this.$on('error' as never, (event: PrismaLogEvent) => {
      this.logger.error(event);
    });

    this.$on('warn' as never, (event: PrismaLogEvent) => {
      this.logger.warn(event);
    });

    this.$on('info' as never, (event: PrismaLogEvent) => {
      this.logger.log(event);
    });

    this.$on('query' as never, (event: PrismaQueryEvent) => {
      this.logger.debug(`Query: ${event.query} - Duration: ${event.duration}ms`);
    });

    await this.$connect();
    this.logger.log('Connected to database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Disconnected from database');
  }

  async cleanDatabase(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => key !== '_engineConfig' && key !== '_clientVersion'
    );

    await Promise.all(
      models.map((modelKey) => {
        const model = this[modelKey as keyof this];
        if (model && typeof model === 'object' && 'deleteMany' in model) {
          return (model as { deleteMany: () => Promise<unknown> }).deleteMany();
        }
        return Promise.resolve();
      })
    );
  }
}
