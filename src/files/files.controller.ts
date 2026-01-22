import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  ParseFilePipe,
  UseInterceptors,
  UploadedFiles,
  Logger,
  NotFoundException,
  Req,
  Res,
} from '@nestjs/common';

import { MaxFileSizeValidator } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { FilesService } from './files.service';
import { UsersService } from '../users/users.service';
import type { Request, Response } from 'express';

@Controller('files')
export class FilesController {
  private readonly logger = new Logger(FilesController.name);

  constructor(
    private readonly filesService: FilesService,
    private readonly usersService: UsersService,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      fileFilter: (_req, file, cb) => {
        const allowedMimeTypes = [
          'application/pdf',
          'image/jpeg',
          'image/png',
          'image/gif',
        ];

        if (allowedMimeTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new Error(
              `Geçersiz dosya türü: ${file.mimetype}. İzin verilen türler: JPG, PNG, GIF, PDF`,
            ),
            false,
          );
        }
      },
    }),
  )
  async upload(
    @UploadedFiles(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 })],
        fileIsRequired: false,
      }),
    )
    files: Express.Multer.File[],
    @Headers('x-user-id') userId: string,
    @Req() req: Request,
  ) {
    if (!userId) {
      this.logger.warn('Kullanıcı bulunamadı');
      throw new BadRequestException('Kullanıcı bulunamadı');
    }

    if (!files || files.length === 0) {
      throw new BadRequestException('En az bir dosya yüklemelisiniz');
    }

    try {
      await this.usersService.findById(userId);

      const baseUrl = `${req.protocol}://${req.get('host')}`;

      const fileData = files.map((file) => ({
        userId,
        originalName: file.originalname,
        filename: file.filename,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path,
      }));

      if (files.length === 1) {
        const created = await this.filesService.createFile(fileData[0]);

        this.logger.log(`Dosya yüklendi | id=${created.id}`);

        return {
          message: 'Dosya yüklendi.',
          file: {
            id: created.id,
            originalName: files[0].originalname,
            url: `${baseUrl}/uploads/${files[0].filename}`,
            mimeType: files[0].mimetype,
            size: files[0].size,
          },
        };
      } else {
        const inserted = await this.filesService.createFiles(fileData);

        this.logger.log(`Dosyalar yüklendi | count=${inserted.count}`);

        return {
          message: 'Dosyalar yüklendi.',
          count: inserted.count,
          files: files.map((file) => ({
            id: file.filename,
            originalName: file.originalname,
            url: `${baseUrl}/uploads/${file.filename}`,
            mimeType: file.mimetype,
            size: file.size,
          })),
        };
      }
    } catch (err) {
      await this.filesService.cleanupFiles(files);

      if (err instanceof NotFoundException) {
        this.logger.warn('Kullanıcı bulunamadı');
        throw err;
      }

      this.logger.error('Veritabanına kaydedilemedi.');
      throw new BadRequestException('Veritabanına kaydedilemedi.');
    }
  }

  @Get('user/:userId')
  async listByUser(@Param('userId') userId: string, @Req() req: Request) {
    await this.usersService.findById(userId);

    const baseUrl = `${req.protocol}://${req.get('host')}`;

    const files = await this.filesService.findByUser(userId);

    return files.map((file) => ({
      id: file.id,
      originalName: file.originalName,
      filename: file.filename,
      url: `${baseUrl}/uploads/${file.filename}`,
      mimeType: file.mimeType,
      size: file.size,
      createdAt: file.createdAt,
    }));
  }

  @Get(':id')
  async download(@Param('id') id: string, @Res() res: Response) {
    const file = await this.filesService.findById(id);

    try {
      const filePath = await this.filesService.getFilePath(file.filename);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${file.originalName}"`,
      );
      res.setHeader('Content-Type', file.mimeType);
      return res.sendFile(filePath);
    } catch {
      throw new NotFoundException('Dosya diskte bulunamadı');
    }
  }

}
