import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFileDto } from './dto/create-file.dto';
import { promises as fs } from 'fs';
import { join } from 'path';

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createFile(fileData: CreateFileDto) {
    return this.prisma.file.create({
      data: fileData,
    });
  }

  async createFiles(fileData: CreateFileDto[]) {
    return this.prisma.file.createMany({
      data: fileData,
    });
  }

  async findByUser(userId: string) {
    return this.prisma.file.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const file = await this.prisma.file.findUnique({
      where: { id },
    });

    if (!file) {
      throw new NotFoundException('Dosya bulunamadı');
    }

    return file;
  }

  async getFilePath(filename: string): Promise<string> {
    const filePath = join(process.cwd(), 'uploads', filename);
    await fs.access(filePath);
    return filePath;
  }

  async cleanupFiles(files: Array<{ path?: string }>) {
    await Promise.allSettled(
      (files ?? []).filter((f) => f?.path).map((f) => fs.unlink(f.path!)),
    );
  }
}

