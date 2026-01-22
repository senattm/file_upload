import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsNotEmpty({ message: 'İsim boş olamaz' })
  @IsString({ message: 'İsim string olmalıdır' })
  @MinLength(2, { message: 'İsim en az 2 karakter olmalıdır' })
  name: string;

  @IsNotEmpty({ message: 'Email boş olamaz' })
  @IsEmail({}, { message: 'Geçerli bir email adresi giriniz' })
  email: string;
}
