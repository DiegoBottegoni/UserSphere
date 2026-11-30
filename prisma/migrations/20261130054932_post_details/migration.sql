-- CreateEnum
CREATE TYPE "public"."PostSize" AS ENUM ('CHICO', 'MEDIANO', 'GRANDE');

-- CreateEnum
CREATE TYPE "public"."PostSex" AS ENUM ('HEMBRA', 'MACHO', 'NO_SE');

-- CreateEnum
CREATE TYPE "public"."Neutered" AS ENUM ('SI', 'NO', 'NO_SE');

-- AlterTable
ALTER TABLE "public"."Post" ADD COLUMN     "age" TEXT,
ADD COLUMN     "breed" TEXT,
ADD COLUMN     "color" TEXT,
ADD COLUMN     "hasCollar" BOOLEAN,
ADD COLUMN     "lostAt" TIMESTAMP(3),
ADD COLUMN     "neutered" "public"."Neutered",
ADD COLUMN     "sex" "public"."PostSex",
ADD COLUMN     "size" "public"."PostSize",
ADD COLUMN     "zone" TEXT;
