const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');

const seedAdmin = async () => {
    try {
        const adminEmail = 'sudhanshu@redsee.com';

        // Remove all other existing Super Admin accounts
        const removed = await prisma.user.deleteMany({
            where: {
                role: 'admin',
                email: { not: adminEmail }
            }
        });
        if (removed.count > 0) {
            console.log(`Removed ${removed.count} existing Super Admin account(s).`);
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('12345678', salt);

        const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
        if (!existingAdmin) {
            await prisma.user.create({
                data: {
                    name: 'Sudhanshu Admin',
                    email: adminEmail,
                    password: hashedPassword,
                    role: 'admin',
                    hasPassword: true,
                    isVerified: true
                }
            });
            console.log('Super Admin account (sudhanshu@redsee.com) seeded successfully.');
        } else {
            await prisma.user.update({
                where: { email: adminEmail },
                data: {
                    name: existingAdmin.name || 'Sudhanshu Admin',
                    password: hashedPassword,
                    role: 'admin',
                    hasPassword: true,
                    isVerified: true
                }
            });
            console.log('Super Admin account (sudhanshu@redsee.com) updated successfully.');
        }

        const coadminEmail = 'sudhanshu4coadmin9@redsee.com';
        const existingCoadmin = await prisma.user.findUnique({ where: { email: coadminEmail } });
        const fullCoadminPerms = [
            'manage_products', 'manage_orders', 'manage_support',
            'manage_categories', 'manage_banners', 'manage_events',
            'manage_discounts', 'manage_inventory', 'manage_studio'
        ];

        if (!existingCoadmin) {
            const coadminPassword = await bcrypt.hash('6Yele9Password#', salt);
            await prisma.user.create({
                data: {
                    name: 'Sudhanshu Staff',
                    email: coadminEmail,
                    password: coadminPassword,
                    role: 'coadmin',
                    hasPassword: true,
                    isVerified: true,
                    permissions: fullCoadminPerms
                }
            });
            console.log('Initial Coadmin account seeded successfully.');
        } else if (!existingCoadmin.permissions.includes('manage_studio')) {
            await prisma.user.update({
                where: { email: coadminEmail },
                data: {
                    permissions: [...existingCoadmin.permissions, 'manage_studio']
                }
            });
        }

        // Seed default categories
        const defaultCategories = [
            { name: 'Oversized', slug: 'oversized', section: 'Men', imageUrl: '/overts.png', order: 1, isActive: true },
            { name: 'Hoodies', slug: 'hoodies', section: 'Men', imageUrl: '/hoodie.png', order: 2, isActive: true },
            { name: 'Cargo', slug: 'cargo', section: 'Men', imageUrl: '/cargo.png', order: 3, isActive: true },
            { name: 'Lower', slug: 'lower', section: 'Men', imageUrl: '/lower.png', order: 4, isActive: true },
            { name: 'Shirts', slug: 'shirts', section: 'Men', imageUrl: '/shirt.png', order: 5, isActive: true },
            { name: 'Jackets', slug: 'jacket', section: 'Men', imageUrl: '/jacket.png', order: 6, isActive: true },
        ];

        for (const cat of defaultCategories) {
            try {
                const exists = await prisma.category.findFirst({
                    where: { OR: [{ slug: cat.slug }, { name: cat.name }] }
                });
                if (!exists) {
                    await prisma.category.create({ data: cat });
                    console.log(`Seeded category: ${cat.name}`);
                } else if (!exists.section && !exists.parentCategory) {
                    await prisma.category.update({
                        where: { id: exists.id },
                        data: { section: cat.section }
                    });
                }
            } catch (catErr) {
                console.warn(`Category seeding skipped for ${cat.name}:`, catErr.message);
            }
        }

        // Seed default lookbook items
        const lookbookCount = await prisma.lookbook.count();
        if (lookbookCount === 0) {
            await prisma.lookbook.createMany({
                data: [
                    {
                        imageUrl: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=600&q=80",
                        chapter: "CHAPTER 01",
                        title: "THE VOID",
                        span: "col-span-2 row-span-2 md:h-[450px]",
                        order: 1,
                        isActive: true
                    },
                    {
                        imageUrl: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&q=80",
                        chapter: "CHAPTER 02",
                        title: "EARTH BOUND",
                        span: "col-span-1 row-span-1 md:h-[217px]",
                        order: 2,
                        isActive: true
                    },
                    {
                        imageUrl: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=600&q=80",
                        chapter: "CHAPTER 03",
                        title: "SHIMMER",
                        span: "col-span-1 row-span-1 md:h-[217px]",
                        order: 3,
                        isActive: true
                    },
                    {
                        imageUrl: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=600&q=80",
                        chapter: "CHAPTER 04",
                        title: "ELECTRIC BLUE",
                        span: "col-span-1 row-span-1 md:h-[217px]",
                        order: 4,
                        isActive: true
                    },
                    {
                        imageUrl: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=600&q=80",
                        chapter: "CHAPTER 05",
                        title: "WATCHMAN",
                        span: "col-span-1 row-span-1 md:h-[217px]",
                        order: 5,
                        isActive: true
                    }
                ]
            });
            console.log('Seeded default Redsee Studios Lookbook chapters.');
        }
    } catch (error) {
        console.error('Error seeding admin/categories:', error);
    }
};

module.exports = seedAdmin;
