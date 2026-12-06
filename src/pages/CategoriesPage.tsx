import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SeoHead } from '../components/SeoHead';

export const CategoriesPage: React.FC = () => {
  const { categories, products } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 font-bengali">
      <SeoHead
        title="সব ক্যাটাগরি — জারাফ ফুড"
        description="মধু, খেজুর, পাটালি গুড়, গাওয়া ঘি, বাদাম ও শুকনো ফলের ক্যাটাগরিগুলো দেখুন।"
      />
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-2xl mb-10"
      >
        <p className="text-xs font-semibold text-[#097308]">ক্যাটাগরি অনুযায়ী খুঁজুন</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#202820] mt-1">
          খাঁটি ও প্রাকৃতিক খাবারের তালিকা
        </h1>
        <p className="text-sm text-[#697568] mt-2">
          যেকোনো ক্যাটাগরিতে ক্লিক করে আপনার পছন্দের খাঁটি পণ্য বেছে নিন।
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id && p.published && !p.archived).length;
          return (
            <Link
              key={cat.id}
              to={`/shop?category=${encodeURIComponent(cat.slug)}`}
              className="group bg-white border border-[#E6E9DF] rounded-2xl overflow-hidden hover:border-[#097308] hover:-translate-y-1 transition-all flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#F5F0E4] overflow-hidden">
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.nameBn || cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#697568] tabular-nums">{count}টি পণ্য</p>
                  <h2 className="text-xl font-bold text-[#202820] mt-1 group-hover:text-[#097308]">
                    {cat.nameBn || cat.name}
                  </h2>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#097308]">
                  <span>পণ্যগুলো দেখুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
