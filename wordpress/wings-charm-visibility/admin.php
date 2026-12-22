<?php defined('ABSPATH') || exit; ?>
<div class="wrap wings-charm-visibility" dir="rtl">
    <h1>نمایش چارم‌ها برای هر بیس</h1>
    <?php if ($catalogue_error) : ?>
        <div class="notice notice-error"><p><?php echo esc_html($catalogue_error); ?></p></div>
    <?php else : ?>
        <?php if ($notice === 'saved') : ?>
            <div class="notice notice-success"><p>تنظیمات نمایش چارم‌های این بیس ذخیره شد.</p></div>
        <?php elseif ($notice === 'invalid' || $notice === 'error') : ?>
            <div class="notice notice-error"><p><?php echo $notice === 'invalid' ? 'بیس یا چارم انتخاب‌شده معتبر نیست.' : 'ذخیره انجام نشد. دوباره تلاش کنید.'; ?></p></div>
        <?php endif; ?>

        <?php if (!$bases) : ?>
            <p>بیس قابل ویرایشی با جایگاه چارمِ تنظیم‌شده پیدا نشد.</p>
        <?php else : ?>
            <form method="get" action="<?php echo esc_url(admin_url('admin.php')); ?>">
                <input type="hidden" name="page" value="<?php echo esc_attr(self::SLUG); ?>">
                <label for="wings-visibility-base">محصول پایه</label>
                <select id="wings-visibility-base" name="base" required>
                    <option value="">انتخاب بیس</option>
                    <?php foreach ($bases as $id => $product) : ?>
                        <option value="<?php echo esc_attr($id); ?>" <?php selected($base_id, $id); ?>>
                            <?php echo esc_html($product->get_name() . ($product->get_sku() ? ' · ' . $product->get_sku() : '')); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
                <button type="submit" class="button">باز کردن تنظیمات بیس</button>
            </form>
        <?php endif; ?>

        <?php if ($selected_base) : ?>
            <form class="card" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" id="wings-visibility-form">
                <h2><?php echo esc_html($selected_base->get_name()); ?></h2>
                <p>چارم‌هایی که انتخاب می‌کنید برای این بیس در «خودت بساز» نمایش داده نمی‌شوند. انتخاب هر چارم شامل تمام رنگ‌ها و مدل‌های آن است.</p>
                <input type="hidden" name="action" value="<?php echo esc_attr(self::SAVE_ACTION); ?>">
                <input type="hidden" name="base" value="<?php echo esc_attr($base_id); ?>">
                <?php wp_nonce_field(self::SAVE_ACTION . '_' . $base_id); ?>

                <?php if ($charms) : ?>
                    <div class="wings-visibility-search" hidden>
                        <label for="wings-visibility-search">جست‌وجوی چارم</label>
                        <input type="search" id="wings-visibility-search" placeholder="نام یا کد محصول">
                        <label><input type="checkbox" id="wings-visibility-selected"> فقط انتخاب‌شده‌ها</label>
                    </div>
                    <fieldset class="wings-visibility-charms">
                        <legend>چارم‌های مخفی</legend>
                        <?php foreach ($charms as $id => $product) : ?>
                            <?php $image = wp_get_attachment_image_url($product->get_image_id(), 'thumbnail'); ?>
                            <label class="wings-visibility-charm">
                                <input type="checkbox" name="charms[]" value="<?php echo esc_attr($id); ?>" <?php checked(isset($hidden[$id])); ?>>
                                <?php if ($image) : ?>
                                    <img src="<?php echo esc_url($image); ?>" alt="" width="40" height="40" loading="lazy">
                                <?php endif; ?>
                                <span>
                                    <?php echo esc_html($product->get_name()); ?>
                                    <?php if ($product->get_sku()) : ?>
                                        <small dir="ltr"><?php echo esc_html($product->get_sku()); ?></small>
                                    <?php endif; ?>
                                </span>
                            </label>
                        <?php endforeach; ?>
                        <p id="wings-visibility-no-results" hidden>چارمی با این فیلتر پیدا نشد.</p>
                    </fieldset>
                    <p id="wings-visibility-count" role="status"></p>
                <?php else : ?>
                    <p>چارم منتشرشده‌ای در فروشگاه پیدا نشد.</p>
                <?php endif; ?>

                <input type="hidden" name="selection_complete" value="1">
                <?php submit_button('ذخیرهٔ تنظیمات نمایش'); ?>
            </form>
        <?php endif; ?>
    <?php endif; ?>
</div>
