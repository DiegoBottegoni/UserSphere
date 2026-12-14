import { Neutered, PostSex, PostSize, PostType } from '@prisma/client';

export type Persona = { id: string; name: string; email: string; replies: string[] };

const farewell =
  '¡Gracias por probar UserSphere! Es una demo: todo lo que hagas acá se borra en 24 horas.';

export const personas = {
  refugio: {
    id: 'd0000000-0000-4000-8000-000000000001',
    name: 'Refugio Huellitas',
    email: 'refugio@demo.invalid',
    replies: [
      '¡Qué bueno que escribas! Toto y Nina siguen buscando familia. ¿Querés coordinar una visita?',
      'Los sábados de 10 a 13 estamos en el refugio, en Palermo. Venís y vemos juntos cuál se adapta mejor a tu casa.',
      farewell,
    ],
  },
  caro: {
    id: 'd0000000-0000-4000-8000-000000000002',
    name: 'Caro Méndez',
    email: 'caro@demo.invalid',
    replies: [
      '¡Gracias por escribir! ¿Viste a Coco? Se perdió cerca de Villa Crespo.',
      'Tiene un collar rojo con chapita. Si lo ves, mandame la ubicación y voy enseguida.',
      farewell,
    ],
  },
  martin: {
    id: 'd0000000-0000-4000-8000-000000000003',
    name: 'Martín Ríos',
    email: 'martin@demo.invalid',
    replies: [
      '¡Hola! Pipa está en tránsito conmigo hasta que encuentre familia. Es re tranquila.',
      'Se lleva bien con otros perros. Si te interesa, te paso las vacunas y coordinamos.',
      farewell,
    ],
  },
} satisfies Record<string, Persona>;

export const personaList: Persona[] = Object.values(personas);

export type DemoPost = {
  id: string;
  publisherId: string;
  name: string;
  description: string;
  type: PostType;
  zone: string;
  color: string;
  size: PostSize;
  sex: PostSex;
  age: string;
  breed: string;
  neutered: Neutered;
  marks?: string;
  lostDaysAgo?: number;
  photos: { id: string; file: string }[];
};

export const demoPosts: DemoPost[] = [
  {
    id: 'd0000000-0000-4000-8000-000000000101',
    publisherId: personas.refugio.id,
    name: 'Toto',
    description:
      'Toto llegó al refugio hace unos meses. Es juguetón, ama las pelotas y se lleva bien con chicos.',
    type: PostType.ADOPCION,
    zone: 'Palermo, CABA',
    color: 'Marrón y blanco',
    size: PostSize.MEDIANO,
    sex: PostSex.MACHO,
    age: '3 años',
    breed: 'Mestizo',
    neutered: Neutered.SI,
    photos: [{ id: 'd0000000-0000-4000-8000-000000000201', file: 'toto.jpg' }],
  },
  {
    id: 'd0000000-0000-4000-8000-000000000102',
    publisherId: personas.refugio.id,
    name: 'Nina',
    description: 'Nina es una cachorra curiosa y mimosa. Busca una familia con paciencia y tiempo.',
    type: PostType.ADOPCION,
    zone: 'Palermo, CABA',
    color: 'Negra',
    size: PostSize.CHICO,
    sex: PostSex.HEMBRA,
    age: '8 meses',
    breed: 'Mestiza',
    neutered: Neutered.NO,
    photos: [{ id: 'd0000000-0000-4000-8000-000000000202', file: 'nina.jpg' }],
  },
  {
    id: 'd0000000-0000-4000-8000-000000000103',
    publisherId: personas.caro.id,
    name: 'Coco',
    description: 'Se escapó del parque. Es asustadizo: si lo ves, no lo corras y avisame.',
    type: PostType.PERDIDO,
    zone: 'Villa Crespo, CABA',
    color: 'Dorado',
    size: PostSize.MEDIANO,
    sex: PostSex.MACHO,
    age: '5 años',
    breed: 'Golden mestizo',
    neutered: Neutered.SI,
    marks: 'Collar rojo con chapita',
    lostDaysAgo: 3,
    photos: [{ id: 'd0000000-0000-4000-8000-000000000203', file: 'coco.jpg' }],
  },
  {
    id: 'd0000000-0000-4000-8000-000000000104',
    publisherId: personas.martin.id,
    name: 'Pipa',
    description:
      'Pipa está en tránsito en casa. Es tranquila, camina bien con correa y duerme mucho.',
    type: PostType.TRANSITO,
    zone: 'Caballito, CABA',
    color: 'Gris atigrado',
    size: PostSize.GRANDE,
    sex: PostSex.HEMBRA,
    age: '6 años',
    breed: 'Mestiza',
    neutered: Neutered.SI,
    photos: [{ id: 'd0000000-0000-4000-8000-000000000204', file: 'pipa.jpg' }],
  },
];

/** The post every guest gets as their own, so they can try editing it. */
export const guestPost = {
  name: 'Luna',
  description:
    'Este post es tuyo: editalo, cambiale el estado o las fotos. Solo lo ves vos y se borra cuando termina tu visita.',
  type: PostType.ADOPCION,
  zone: 'Tu barrio',
  color: 'Blanca con manchas',
  size: PostSize.MEDIANO,
  sex: PostSex.HEMBRA,
  age: '2 años',
  breed: 'Mestiza',
  neutered: Neutered.SI,
};

export const guestPostPhotos = [
  { file: 'luna-1.jpg', storageKey: 'demo/templates/luna-1.jpg' },
  { file: 'luna-2.jpg', storageKey: 'demo/templates/luna-2.jpg' },
];

export const welcomeMessage =
  '¡Hola! Bienvenido a UserSphere. Estás en modo invitado: lo que hagas solo lo ves vos y se borra en 24 horas. Escribinos y te respondemos al toque.';

export const demoPhotoKey = (postId: string, file: string) => `demo/posts/${postId}/${file}`;
