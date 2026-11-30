/*
  Warnings:

  - You are about to drop the `Dog` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "public"."PostType" AS ENUM ('ADOPCION', 'PERDIDO');

-- CreateEnum
CREATE TYPE "public"."PostStatus" AS ENUM ('EN_BUSQUEDA', 'RESERVADO', 'ADOPTADO');

-- DropForeignKey
ALTER TABLE "public"."Dog" DROP CONSTRAINT "Dog_publisherId_fkey";

-- DropTable
DROP TABLE "public"."Dog";

-- DropEnum
DROP TYPE "public"."DogStatus";

-- CreateTable
CREATE TABLE "public"."Post" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "public"."PostType" NOT NULL DEFAULT 'ADOPCION',
    "status" "public"."PostStatus" NOT NULL DEFAULT 'EN_BUSQUEDA',
    "publisherId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."Post" ADD CONSTRAINT "Post_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
