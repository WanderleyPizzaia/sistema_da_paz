CREATE TABLE "MetaSnapshot" (
    "fonte" TEXT NOT NULL,
    "ativoId" TEXT NOT NULL,
    "dados" JSONB,
    "sincronizado" TIMESTAMP(3),
    "erro" TEXT,
    "bloqueadoAte" TIMESTAMP(3),
    CONSTRAINT "MetaSnapshot_pkey" PRIMARY KEY ("fonte", "ativoId")
);
