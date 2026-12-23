import Link from "next/link";
import {
  ArrowUpLeft,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Sparkles,
} from "lucide-react";
import { storeContact } from "@/config/contact";
import styles from "./contact.module.css";

export function ContactInfo() {
  return (
    <aside className={styles.contactInfo} aria-label="راه‌های ارتباطی وینگز">
      <p className={styles.eyebrow} lang="en" dir="ltr">
        LET’S MAKE A CONNECTION
      </p>
      <h2>
        هر پیام،
        <br />
        شروع یک آشنایی‌ست<span>.</span>
      </h2>
      <p className={styles.infoDescription}>
        برای انتخاب یک قطعه کمک می‌خواهی، دربارهٔ سفارشت سؤال داری یا ایده‌ای
        برای همکاری در ذهن داری؟ از همین‌جا شروع کنیم.
      </p>
      <div className={styles.channelList}>
        <a href={storeContact.phoneHref} className={styles.channel}>
          <span className={styles.channelIcon}>
            <Phone size={21} strokeWidth={1.3} aria-hidden="true" />
          </span>
          <span>
            <strong>تلفن ثابت</strong>
            <span className={styles.channelValue} dir="ltr">
              {storeContact.phone}
            </span>
          </span>
          <ArrowUpLeft size={17} aria-hidden="true" />
        </a>
        <a href={`mailto:${storeContact.email}`} className={styles.channel}>
          <span className={styles.channelIcon}>
            <Mail size={21} strokeWidth={1.3} aria-hidden="true" />
          </span>
          <span>
            <strong>پست الکترونیکی</strong>
            <span className={styles.channelValue} dir="ltr">
              {storeContact.email}
            </span>
          </span>
          <ArrowUpLeft size={17} aria-hidden="true" />
        </a>
        <address className={`${styles.channel} ${styles.addressChannel}`}>
          <span className={styles.channelIcon}>
            <MapPin size={21} strokeWidth={1.3} aria-hidden="true" />
          </span>
          <span>
            <strong>نشانی</strong>
            <span className={styles.channelValue}>{storeContact.address}</span>
            <span className={styles.channelValue}>
              کد پستی <bdi dir="ltr">{storeContact.postalCode}</bdi>
            </span>
          </span>
        </address>
        <a href="#contact-form" className={styles.channel}>
          <span className={styles.channelIcon}>
            <MessageCircle size={21} strokeWidth={1.3} />
          </span>
          <span>
            <strong>پیامت را اینجا بگذار</strong>
            <small>سؤال، پیشنهاد یا شروع یک همکاری</small>
          </span>
          <ArrowUpLeft size={17} />
        </a>
        <Link href="/account" className={styles.channel}>
          <span className={styles.channelIcon}>
            <Package size={21} strokeWidth={1.3} />
          </span>
          <span>
            <strong>از سفارشت خبر بگیر</strong>
            <small>مشاهدهٔ سفارش‌ها در حساب کاربری</small>
          </span>
          <ArrowUpLeft size={17} />
        </Link>
      </div>
      <div className={styles.orderNote}>
        <Sparkles size={20} strokeWidth={1.2} />
        <div>
          <h3>یک جزئیات کوچک، یک کمک بزرگ</h3>
          <p>
            اگر دربارهٔ سفارشت می‌نویسی، شمارهٔ سفارش و شمارهٔ تماس ثبت‌شده را
            هم بفرست تا بهتر راهنمایی‌ات کنیم.
          </p>
        </div>
      </div>
      <span className={styles.infoSignature} lang="en" dir="ltr">
        A little closer to you.
      </span>
    </aside>
  );
}
