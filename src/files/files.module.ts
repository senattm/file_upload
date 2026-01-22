import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { UsersModule } from '../users/users.module';
import { PrismaModule } from '../prisma/prisma.module';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { promises as fs } from 'fs';
import crypto from 'crypto';

@Module({
  imports: [
    MulterModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const uploadsDir =
          configService.get<string>('UPLOAD_PATH') ||
          join(process.cwd(), 'uploads');

        await fs.mkdir(uploadsDir, { recursive: true }).catch(() => {});

        return {
          storage: diskStorage({
            destination: (_req, _file, cb) => {
              cb(null, uploadsDir);
            },
            filename: (_req, file, cb) => {
              const ext = extname(file.originalname || '');
              const filename = `${crypto.randomUUID()}${ext}`;
              cb(null, filename);
            },
          }),
        };
      },
      inject: [ConfigService],
    }),
    UsersModule,
    PrismaModule,
  ],
  controllers: [FilesController],
  providers: [FilesService],
})
export class FilesModule {}
