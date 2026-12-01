import { Neutered, PostSex, PostSize, PostStatus, PostType } from '@prisma/client';

export interface PostPublisherDTO {
  id: string;
  name: string;
}

export interface PostImageDTO {
  id: string;
  isPrimary: boolean;
}

export interface PostResponseDTO {
  id: string;
  name: string;
  description: string;
  type: PostType;
  status: PostStatus;
  zone: string | null;
  color: string | null;
  size: PostSize | null;
  sex: PostSex | null;
  age: string | null;
  breed: string | null;
  neutered: Neutered | null;
  lostAt: Date | null;
  marks: string | null;
  publisherId: string;
  createdAt: Date;
  updatedAt: Date;
  publisher: PostPublisherDTO;
  images: PostImageDTO[];
}
