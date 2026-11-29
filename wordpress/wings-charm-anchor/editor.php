<?php defined('ABSPATH') || exit; ?>
<div class="wrap" id="wings-charm-anchor" dir="ltr" data-config="<?php echo esc_attr(wp_json_encode($config)); ?>">
    <h1>Charm Anchor</h1>
    <p>Drag the charm until its loop meets the fixed center point. Save to replace the WooCommerce product image with the aligned WebP.</p>
    <div class="wings-anchor-workspace">
        <div class="wings-anchor-preview">
            <div class="wings-anchor-stage" tabindex="0" role="group" aria-label="Charm alignment canvas" aria-describedby="wings-anchor-keys">
                <canvas hidden aria-label="Charm artwork"></canvas>
                <span class="wings-anchor-target" aria-hidden="true"></span>
            </div>
            <p class="description" id="wings-anchor-keys">Use the arrow keys to nudge the charm. Hold Shift for bigger steps.</p>
        </div>
        <div class="wings-anchor-controls">
            <label for="wings-anchor-search">Find a charm</label>
            <input type="search" id="wings-anchor-search" placeholder="Name or product ID">
            <label for="wings-anchor-product">Charm</label>
            <select id="wings-anchor-product"></select>
            <div class="wings-anchor-actions">
                <button type="button" class="button" data-action="media">Media Library</button>
                <button type="button" class="button" data-action="file">Choose file</button>
                <input type="file" accept="image/*" hidden>
            </div>
            <fieldset>
                <legend>Canvas tool</legend>
                <label><input type="radio" name="wings-anchor-tool" value="move" checked> Move charm</label>
                <label><input type="radio" name="wings-anchor-tool" value="remove"> Remove color</label>
                <label><input type="radio" name="wings-anchor-tool" value="erase"> Erase</label>
            </fieldset>
            <p class="description" data-tool-help></p>
            <label data-for-tool="remove" hidden>Color tolerance <input type="range" data-tolerance min="0" max="120" value="32"></label>
            <label data-for-tool="erase" hidden>Brush size <input type="range" data-brush min="4" max="120" value="26"></label>
            <label for="wings-anchor-scale">Charm size</label>
            <div class="wings-anchor-size">
                <input type="range" id="wings-anchor-scale" aria-describedby="wings-anchor-scale-limit">
                <span data-scale-value aria-hidden="true"></span>
            </div>
            <p class="description" id="wings-anchor-scale-limit" hidden>Size is limited by the artwork’s edges at this anchor.</p>
            <div class="wings-anchor-actions">
                <button type="button" class="button" data-action="undo">Undo</button>
                <button type="button" class="button" data-action="reset">Revert edits</button>
            </div>
            <button type="button" class="button button-primary" data-action="save">Save WebP and anchor</button>
            <p role="status" data-status></p>
        </div>
    </div>
</div>
