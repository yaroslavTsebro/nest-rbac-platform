import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CaslAbilityFactory, Action, AppAbility } from '../casl/casl-ability.factory';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { User, PostStatus } from '@prisma/client';

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name);

  constructor(
    private prisma: PrismaService,
    private caslAbilityFactory: CaslAbilityFactory,
  ) {}

  async create(createPostDto: CreatePostDto, currentUser: User) {
    const post = await this.prisma.post.create({
      data: {
        ...createPostDto,
        authorId: currentUser.id,
        publishedAt:
          createPostDto.status === PostStatus.PUBLISHED ? new Date() : null,
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(`Post created: ${post.id} by ${currentUser.username}`);
    return post;
  }

  async findAll(currentUser: User, ability: AppAbility) {
    const posts = await this.prisma.post.findMany({
      include: {
        author: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const accessiblePosts = posts.filter((post) => ability.can(Action.Read, post));

    return accessiblePosts.map((post) => {
      return this.caslAbilityFactory.filterFields(ability, Action.Read, post, post);
    });
  }

  async findOne(id: string, currentUser: User, ability: AppAbility) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (!ability.can(Action.Read, post)) {
      throw new ForbiddenException('Cannot read this post');
    }

    if (post.isPublic && post.authorId !== currentUser.id) {
      await this.prisma.post.update({
        where: { id },
        data: { viewCount: { increment: 1 } },
      });
      post.viewCount += 1;
    }

    return this.caslAbilityFactory.filterFields(ability, Action.Read, post, post);
  }

  async update(
    id: string,
    updatePostDto: UpdatePostDto,
    currentUser: User,
    ability: AppAbility,
  ) {
    const post = await this.prisma.post.findUnique({ where: { id } });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (!ability.can(Action.Update, post)) {
      throw new ForbiddenException('Cannot update this post');
    }

    const updateData: UpdatePostDto & { publishedAt?: Date } = { ...updatePostDto };
    if (
      updatePostDto.status === PostStatus.PUBLISHED &&
      post.status !== PostStatus.PUBLISHED
    ) {
      updateData.publishedAt = new Date();
    }

    const updatedPost = await this.prisma.post.update({
      where: { id },
      data: updateData,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(`Post updated: ${updatedPost.id} by ${currentUser.username}`);

    return this.caslAbilityFactory.filterFields(
      ability,
      Action.Read,
      updatedPost,
      updatedPost,
    );
  }

  async remove(id: string, currentUser: User, ability: AppAbility) {
    const post = await this.prisma.post.findUnique({ where: { id } });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (!ability.can(Action.Delete, post)) {
      throw new ForbiddenException('Cannot delete this post');
    }

    await this.prisma.post.delete({ where: { id } });

    this.logger.log(`Post deleted: ${post.id} by ${currentUser.username}`);

    return { message: 'Post deleted successfully' };
  }

  async findByAuthor(authorId: string, currentUser: User, ability: AppAbility) {
    const posts = await this.prisma.post.findMany({
      where: { authorId },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const accessiblePosts = posts.filter((post) => ability.can(Action.Read, post));

    return accessiblePosts.map((post) => {
      return this.caslAbilityFactory.filterFields(ability, Action.Read, post, post);
    });
  }
}
