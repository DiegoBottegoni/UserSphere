import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ServiceUnavailableError } from '@/infrastructure/errors/ServiceUnavailableError';

export type StoredObject = {
  body: Buffer;
  contentType: string;
};

export interface ObjectStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
}

class MemoryObjectStorage implements ObjectStorage {
  private readonly objects = new Map<string, StoredObject>();

  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }

  async get(key: string) {
    return this.objects.get(key) ?? null;
  }

  async delete(key: string) {
    this.objects.delete(key);
  }
}

class UnconfiguredObjectStorage implements ObjectStorage {
  async put(_key: string, _body: Buffer, _contentType: string): Promise<void> {
    throw new ServiceUnavailableError('Image storage is not configured');
  }

  async get(_key: string): Promise<StoredObject | null> {
    throw new ServiceUnavailableError('Image storage is not configured');
  }

  async delete(_key: string): Promise<void> {
    return undefined;
  }
}

class S3ObjectStorage implements ObjectStorage {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string
  ) {}

  async put(key: string, body: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      })
    );
  }

  async get(key: string) {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key })
      );
      const bytes = await result.Body?.transformToByteArray();
      if (!bytes) return null;
      return {
        body: Buffer.from(bytes),
        contentType: result.ContentType || 'application/octet-stream',
      };
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === 'NoSuchKey' || name === 'NotFound') return null;
      throw new ServiceUnavailableError('Could not read the photo');
    }
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

const fromEnv = (): ObjectStorage => {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const bucket = process.env.OBJECT_BUCKET;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return new UnconfiguredObjectStorage();
  }

  return new S3ObjectStorage(
    new S3Client({
      region: process.env.AWS_REGION || process.env.NEON_STORAGE_REGION || 'us-east-1',
      endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    }),
    bucket
  );
};

let current: ObjectStorage = fromEnv();

export const getObjectStorage = () => current;

export const setObjectStorage = (storage: ObjectStorage) => {
  current = storage;
};

export const memoryObjectStorage = () => new MemoryObjectStorage();

export const unconfiguredObjectStorage = () => new UnconfiguredObjectStorage();
