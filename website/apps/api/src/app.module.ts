import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CommonModule } from './common/common.module';
import { PrismaModule } from './database/prisma.module';
import { HealthModule } from './health/health.module';
import { AdminModule } from './modules/admin/admin.module';
import { AiGeneratorModule } from './modules/ai-generator/ai-generator.module';
import { AuthModule } from './modules/auth/auth.module';
import { GamificationModule } from './modules/gamification/gamification.module';
import { PracticeModule } from './modules/practice/practice.module';
import { RoadmapsModule } from './modules/roadmaps/roadmaps.module';
import { VocabularyModule } from './modules/vocabulary/vocabulary.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    CommonModule,
    HealthModule,
    AuthModule,
    VocabularyModule,
    RoadmapsModule,
    PracticeModule,
    AiGeneratorModule,
    GamificationModule,
    AdminModule,
  ],
})
export class AppModule {}
