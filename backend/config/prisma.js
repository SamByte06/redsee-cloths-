const { PrismaClient } = require('@prisma/client');

const attachMongoId = (val) => {
  if (Array.isArray(val)) {
    return val.map(attachMongoId);
  }
  if (val && typeof val === 'object' && !(val instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = attachMongoId(v);
    }
    if (out.id !== undefined && out._id === undefined) {
      out._id = out.id;
    }
    return out;
  }
  return val;
};

const createExtendedPrisma = () => {
  const base = new PrismaClient();
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const result = await query(args);
          return attachMongoId(result);
        },
      },
    },
  });
};

const globalForPrisma = global;
const prisma = globalForPrisma.prisma || createExtendedPrisma();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;
