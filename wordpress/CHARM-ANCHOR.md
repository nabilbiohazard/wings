# Wings Charm Anchor

Upload [Wings Commerce 1.3.2](wings-commerce-1.3.2.zip) through **Plugins → Add New → Upload Plugin** and replace the installed Wings Commerce version. Then upload and activate [Wings Charm Anchor 1.0.2](wings-charm-anchor-1.0.2.zip) as a separate plugin.

1. Open **WooCommerce → Charm Anchor** and select a published charm or variation. Search by name or product ID. The list uses WooCommerce’s Charms category and its subcategories.
2. Use the current image, choose another from the Media Library, or choose a local file. For opaque images, use **Remove color** and click the background. Adjust color tolerance, then use **Erase** for any spots that remain. Existing cutouts can go straight to alignment.
3. Choose **Move charm**. Drag the image until the charm’s loop meets the pink point in the center. Use the arrow keys to nudge the image. Hold **Shift** to move it farther.
4. Adjust **Charm size** to preview how the artwork scales around the pink point. Start at 100% and move left for smaller or right for larger. The editor limits enlargement to fit the artwork without clipping.
5. Click **Save WebP and anchor**. This replaces the selected product or variation’s WooCommerce image with the aligned, resized WebP. Reopen the storefront designer to see the new size and placement.

Already aligned charms from version 1.0.0 can be reopened and saved again to update their product images with the existing placement. The older designer reads the aligned WebP directly from the WooCommerce product image. Each variation has its own placement.

The 10 charm images bundled with the repository are also available as lossless WebP files. They retain the originals’ alpha channel, dimensions, and anchor coordinates.
