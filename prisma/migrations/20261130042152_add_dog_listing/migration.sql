-- CreateEnum
CREATE TYPE "public"."DogStatus" AS ENUM ('EN_BUSQUEDA', 'RESERVADO', 'ADOPTADO');

-- CreateTable
CREATE TABLE "public"."Dog" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "public"."DogStatus" NOT NULL DEFAULT 'EN_BUSQUEDA',
    "publisherId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."Dog" ADD CONSTRAINT "Dog_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
