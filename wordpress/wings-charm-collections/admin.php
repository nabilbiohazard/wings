<?php defined('ABSPATH') || exit; ?>
<div class="wrap wings-collections" dir="rtl">
    <h1>کالکشن‌های چارم صفحهٔ اصلی</h1>
    <p>برای هر کالکشن حداکثر <?php echo esc_html(number_format_i18n(self::LIMIT)); ?> چارم منتشرشده از ووکامرس انتخاب کنید. اولین چارم، پیش‌نمایش اولیهٔ کالکشن است.</p>

    <nav class="nav-tab-wrapper" aria-label="کالکشن‌های صفحهٔ اصلی">
        <?php foreach (self::COLLECTIONS as $key => $label) : ?>
            <a class="nav-tab<?php echo $key === $active ? ' nav-tab-active' : ''; ?>"
                <?php if ($key === $active) echo 'aria-current="page"'; ?>
                href="<?php echo esc_url(add_query_arg(array('page' => self::SLUG, 'collection' => $key), admin_url('admin.php'))); ?>">
                <?php echo esc_html($label); ?>
            </a>
        <?php endforeach; ?>
    </nav>

    <?php if ($notice === 'saved') : ?>
        <div class="notice notice-success"><p>کالکشن ذخیره شد.</p></div>
    <?php elseif ($notice === 'invalid' || $notice === 'error') : ?>
        <div class="notice notice-error"><p><?php echo $notice === 'invalid' ? 'انتخاب‌ها معتبر نیستند. چارم‌های منتشرشده را دوباره انتخاب کنید.' : 'ذخیرهٔ کالکشن انجام نشد. دوباره تلاش کنید.'; ?></p></div>
    <?php endif; ?>

    <form id="wings-charm-collection" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" method="post">
        <h2><?php echo esc_html(self::COLLECTIONS[$active]); ?></h2>
        <input type="hidden" name="action" value="<?php echo esc_attr(self::SAVE_ACTION); ?>">
        <input type="hidden" name="collection" value="<?php echo esc_attr($active); ?>">
        <input type="hidden" name="products" value="<?php echo esc_attr(implode(',', is_array($saved) ? $saved : array())); ?>">
        <?php wp_nonce_field(self::SAVE_ACTION . '_' . $active); ?>

        <?php if (!is_array($saved)) : ?>
            <p class="description">تا اولین ذخیره، تصاویر نمایشی این کالکشن در سایت دیده می‌شوند.</p>
        <?php endif; ?>
        <div class="wings-collections-fields">
            <label for="wings-charm-search">نام یا SKU چارم</label>
            <input id="wings-charm-search" type="search" autocomplete="off" placeholder="جست‌وجو در چارم‌ها">
            <label for="wings-charm-product">نتایج جست‌وجو</label>
            <div class="wings-collections-picker">
                <select id="wings-charm-product"></select>
                <button type="button" class="button" id="wings-add-charm" disabled>افزودن به کالکشن</button>
            </div>
        </div>
        <h3>چارم‌های انتخاب‌شده</h3>
        <ol id="wings-selected-charms" class="wings-collections-list"></ol>
        <p id="wings-charm-count" role="status" class="description"></p>
        <p><button type="submit" class="button button-primary" disabled>ذخیرهٔ کالکشن</button></p>
        <noscript><p>برای انتخاب چارم‌ها، جاوااسکریپت مرورگر را فعال کنید.</p></noscript>
    </form>
    <script type="application/json" id="wings-charm-catalogue"><?php echo wp_json_encode(array('limit' => self::LIMIT, 'products' => $catalogue), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?></script>
</div>
