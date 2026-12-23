import type { Metadata } from "next";
import Link from "next/link";
import { HeaderBackdrop } from "@/components/header-backdrop";
import { storeContact } from "@/config/contact";

export const metadata: Metadata = {
  title: "قوانین و مقررات | وینگز گالری",
  description: "شرایط خرید، پرداخت، ارسال و حق انصراف از خرید در وینگز گالری.",
};

const linkClass = "text-[#79465a] underline underline-offset-4";
const headingClass = "text-lg font-semibold text-[#38292e]";

export default function TermsPage() {
  return (
    <main className="commerce-page min-h-screen">
      <HeaderBackdrop />
      <div className="site-container py-10 sm:py-14">
        <article className="commerce-panel mx-auto max-w-3xl space-y-8 text-sm leading-7 text-[#53424a] sm:text-base">
          <h1 className="text-3xl font-semibold text-[#38292e]">
            قوانین و مقررات
          </h1>

          <section className="space-y-3">
            <h2 className={headingClass}>اطلاعات فروشنده و پشتیبانی</h2>
            <address className="space-y-1 not-italic">
              <p>فروشگاه اینترنتی وینگز گالری</p>
              <p>{storeContact.address}</p>
              <p>کد پستی <bdi dir="ltr">{storeContact.postalCode}</bdi></p>
              <p>
                تلفن ثابت{" "}
                <a className={linkClass} href={storeContact.phoneHref} dir="ltr">
                  {storeContact.phone}
                </a>
              </p>
              <p>
                پست الکترونیکی{" "}
                <a className={linkClass} href={`mailto:${storeContact.email}`} dir="ltr">
                  {storeContact.email}
                </a>
              </p>
            </address>
            <p>
              برای پیگیری سفارش، پشتیبانی پس از فروش یا ثبت شکایت می‌توانید
              از راه‌های بالا یا فرم <Link className={linkClass} href="/contact">تماس با ما</Link> استفاده
              کنید. اگر کالایی ضمانت یا شرایط ویژه‌ای دارد، جزئیات آن پیش از
              خرید اعلام می‌شود.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={headingClass}>شرایط خرید، پرداخت و ارسال (مادهٔ ۳۳)</h2>
            <p>
              پیش از خرید، مشخصات، گزینه‌ها و قیمت کالا را در صفحهٔ محصول و
              جزئیات سفارش را در سبد خرید بررسی کنید. مبلغ کالا، هزینهٔ ارسال
              و هر هزینهٔ دیگر، از جمله مالیات در صورت تعلق، پیش از پرداخت
              اعلام می‌شود. پیشنهادهای زمان‌دار تا مهلت اعلام‌شده معتبرند.
              قیمت سفارش‌هایی که نیاز به بررسی دارند، پیش از پرداخت تأیید
              می‌شود.
            </p>
            <p>
              پرداخت به‌صورت کارت‌به‌کارت انجام می‌شود و رسید در گفت‌وگوی
              واتس‌اپِ معرفی‌شده در صفحهٔ ثبت سفارش ارسال می‌شود. هزینهٔ پست
              در خلاصهٔ سفارش نمایش داده می‌شود. در صورت انتخاب پیک، کرایه
              جداگانه پرداخت می‌شود. پیش از پرداختِ سفارش، کرایهٔ پیک و زمان
              تقریبی تحویل را با فروشگاه هماهنگ کنید.
            </p>
            <p>
              اگر به دلیل نبود موجودی امکان تحویل سفارش فراهم نشود، مبلغ
              دریافتی فوراً بازگردانده می‌شود.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={headingClass}>حق انصراف و بازگشت کالا (مواد ۳۷ و ۳۸)</h2>
            <p>
              در خرید اینترنتی، برای کالاهای مشمول حق انصراف، حداقل هفت روز
              کاری فرصت دارید بدون جریمه و بدون نیاز به بیان دلیل از خرید
              منصرف شوید. این مهلت از زمان تحویل کالا آغاز می‌شود، به شرط
              اینکه اطلاعات لازم طبق مواد ۳۳ و ۳۴ در اختیار شما قرار گرفته
              باشد. اگر اطلاعات بعد از تحویل ارائه شود، مهلت از زمان ارائهٔ
              آن اطلاعات آغاز می‌شود.
            </p>
            <p>
              برای انصراف، در مهلت قانونی از طریق راه‌های تماس بالا، مشخصات
              خرید و درخواست خود را اعلام کنید تا بازپس‌فرستادن کالا هماهنگ
              شود. تنها هزینه‌ای که بابت انصراف بر عهدهٔ شماست، هزینهٔ
              بازپس‌فرستادن کالا است. پس از اعلام انصراف، تمام مبلغ دریافتی
              در اولین فرصت به شما برگردانده می‌شود.
            </p>
            <p>
              طبق آیین‌نامهٔ اجرایی مادهٔ ۳۸، کالای ساخته‌شده با مشخصات فردی
              شما که به‌وضوح جنبهٔ شخصی دارد، از حق انصراف مستثناست، مگر
              اینکه برای همان سفارش ترتیب دیگری توافق شده باشد. برای کالای
              معیوب یا مغایر با سفارش، از راه‌های تماس فروشگاه موضوع را
              پیگیری کنید. در صورت ارسال کالای مغایر، هزینهٔ بازگشت بر عهدهٔ
              فروشگاه است.
            </p>
          </section>

          <p className="border-t border-[#eee3e5] pt-5 text-sm">
            <a className={linkClass} href="https://dadrahnama.ir/law/41">
              متن قانون تجارت الکترونیکی
            </a>
          </p>
        </article>
      </div>
    </main>
  );
}
