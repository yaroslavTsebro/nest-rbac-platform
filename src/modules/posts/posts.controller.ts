import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { PostsService } from './posts.service';
import type { CreatePostDto } from './dto/create-post.dto';
import type { UpdatePostDto } from './dto/update-post.dto';
import { PostEntity } from './entities/post.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PoliciesGuard } from '../casl/guards/policies.guard';
import { CheckPolicies } from '../casl/decorators/check-policies.decorator';
import { Action } from '../casl/casl-ability.factory';
import type { User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestWithAbility } from '../../common/interfaces/request-with-ability.interface';

@ApiTags('Posts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Post()
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Create, 'Post'))
  @ApiOperation({ summary: 'Create a new post' })
  @ApiResponse({ status: 201, description: 'Post created', type: PostEntity })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  create(@Body() createPostDto: CreatePostDto, @CurrentUser() user: User) {
    return this.postsService.create(createPostDto, user);
  }

  @Get()
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Post'))
  @ApiOperation({
    summary: 'Get all posts (filtered by permissions - public or own)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns list of posts',
    type: [PostEntity],
  })
  findAll(@CurrentUser() user: User, @Request() req: RequestWithAbility) {
    return this.postsService.findAll(user, req.ability);
  }

  @Get('author/:authorId')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Post'))
  @ApiOperation({ summary: 'Get posts by author' })
  @ApiParam({ name: 'authorId', description: 'Author User ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns posts by author',
    type: [PostEntity],
  })
  findByAuthor(
    @Param('authorId') authorId: string,
    @CurrentUser() user: User,
    @Request() req: RequestWithAbility,
  ) {
    return this.postsService.findByAuthor(authorId, user, req.ability);
  }

  @Get(':id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Post'))
  @ApiOperation({ summary: 'Get post by ID (increments view count)' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  @ApiResponse({ status: 200, description: 'Returns post', type: PostEntity })
  @ApiResponse({ status: 404, description: 'Post not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  findOne(@Param('id') id: string, @CurrentUser() user: User, @Request() req: RequestWithAbility) {
    return this.postsService.findOne(id, user, req.ability);
  }

  @Patch(':id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Post'))
  @ApiOperation({
    summary: 'Update post (owner + moderator for published + admin)',
  })
  @ApiParam({ name: 'id', description: 'Post ID' })
  @ApiResponse({ status: 200, description: 'Post updated', type: PostEntity })
  @ApiResponse({ status: 404, description: 'Post not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  update(
    @Param('id') id: string,
    @Body() updatePostDto: UpdatePostDto,
    @CurrentUser() user: User,
    @Request() req: RequestWithAbility,
  ) {
    return this.postsService.update(id, updatePostDto, user, req.ability);
  }

  @Delete(':id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'Post'))
  @ApiOperation({ summary: 'Delete post (owner + admin)' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  @ApiResponse({ status: 200, description: 'Post deleted' })
  @ApiResponse({ status: 404, description: 'Post not found' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  remove(@Param('id') id: string, @CurrentUser() user: User, @Request() req: RequestWithAbility) {
    return this.postsService.remove(id, user, req.ability);
  }
}
