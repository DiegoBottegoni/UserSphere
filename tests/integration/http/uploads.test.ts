import { Person, registerPerson } from '../../helpers/testServer';
import {
  memoryObjectStorage,
  setObjectStorage,
  unconfiguredObjectStorage,
} from '@/infrastructure/storage/objectStorage';
import { MAX_PHOTO_BYTES } from '@/features/posts/postImageService';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe('HTTP photo uploads', () => {
  let ada: Person;
  let photosPath: string;

  beforeEach(async () => {
    setObjectStorage(memoryObjectStorage());
    ada = await registerPerson('ada@example.com');
    const post = await ada.agent
      .post('/api/v1/posts')
      .send({ name: 'Luna', description: 'Busca casa' })
      .expect(201);
    photosPath = `/api/v1/posts/${post.body.id}/images`;
  });

  afterAll(() => setObjectStorage(memoryObjectStorage()));

  const upload = (...files: Buffer[]) => {
    const req = ada.agent.post(photosPath);
    files.forEach((file, index) => req.attach('photos', file, `photo-${index}.jpg`));
    return req;
  };

  it('stores photos, marks the chosen one as primary and serves them back', async () => {
    const response = await ada.agent
      .post(photosPath)
      .attach('photos', jpeg, 'a.jpg')
      .attach('photos', png, 'b.png')
      .field('primaryIndex', '1')
      .expect(201);

    const [first, second] = response.body.images;
    expect(first.isPrimary).toBe(false);
    expect(second.isPrimary).toBe(true);

    const served = await ada.agent.get(`${photosPath}/${second.id}`).expect(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(Buffer.from(served.body)).toEqual(png);
  });

  it('rejects more than three photos in one request', async () => {
    const response = await upload(jpeg, jpeg, jpeg, jpeg).expect(400);

    expect(response.body.error.message).toBe('A post can have at most 3 photos');
  });

  it('rejects going over three photos across requests', async () => {
    await upload(jpeg, jpeg).expect(201);

    const response = await upload(jpeg, jpeg).expect(400);

    expect(response.body.error.message).toBe('A post can have at most 3 photos');
  });

  it('rejects a photo over 2 MB', async () => {
    const big = Buffer.concat([jpeg, Buffer.alloc(MAX_PHOTO_BYTES)]);

    const response = await upload(big).expect(400);

    expect(response.body.error.message).toBe('Each photo can be at most 2 MB');
  });

  it('rejects a file that is not a JPEG, PNG or WebP image', async () => {
    const response = await upload(Buffer.from('<svg onload="alert(1)"/>')).expect(400);

    expect(response.body.error.message).toBe('Photos must be JPEG, PNG, or WebP');
  });

  it('rejects a request without photos and an invalid primary photo', async () => {
    await ada.agent.post(photosPath).expect(400);

    const response = await ada.agent
      .post(photosPath)
      .attach('photos', jpeg, 'a.jpg')
      .field('primaryIndex', 'first')
      .expect(400);
    expect(response.body.error.message).toBe('Invalid primary photo');
  });

  it('answers 503 when the photo storage is not configured', async () => {
    setObjectStorage(unconfiguredObjectStorage());

    const response = await upload(jpeg).expect(503);

    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});
