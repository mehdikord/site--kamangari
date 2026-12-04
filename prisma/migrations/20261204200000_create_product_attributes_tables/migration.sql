-- Dynamic product attributes.
--
-- Replaces the free-form `product_specs` rows and the fixed `products.flavor` / `products.material`
-- columns with attributes that are defined once, attached to categories and filled in per product.
-- Existing data is carried over before the old table and columns are dropped:
--   * every distinct spec label becomes a TEXT attribute
--   * "طعم" (flavor) and "جنس" (material) become filterable SELECT attributes with options
--   * labels whose values are all yes/no words become CHECKBOX attributes
--   * each category gets the attributes its products used

-- CreateTable
CREATE TABLE `attributes` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `description` VARCHAR(500) NULL,
    `type` ENUM('TEXT', 'NUMBER', 'SELECT', 'CHECKBOX') NOT NULL DEFAULT 'TEXT',
    `unit` VARCHAR(30) NULL,
    `is_multiple` BOOLEAN NOT NULL DEFAULT true,
    `is_required` BOOLEAN NOT NULL DEFAULT false,
    `is_filterable` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `attributes_name_key`(`name`),
    UNIQUE INDEX `attributes_slug_key`(`slug`),
    INDEX `attributes_sort_order_idx`(`sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attribute_options` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `attribute_id` BIGINT UNSIGNED NOT NULL,
    `value` VARCHAR(100) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `attribute_options_attribute_id_value_key`(`attribute_id`, `value`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category_attributes` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `category_id` BIGINT UNSIGNED NOT NULL,
    `attribute_id` BIGINT UNSIGNED NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `category_attributes_attribute_id_idx`(`attribute_id`),
    UNIQUE INDEX `category_attributes_category_id_attribute_id_key`(`category_id`, `attribute_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_attributes` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `product_id` BIGINT UNSIGNED NOT NULL,
    `attribute_id` BIGINT UNSIGNED NOT NULL,
    `value_text` VARCHAR(255) NULL,
    `value_number` DECIMAL(15, 3) NULL,
    `value_boolean` BOOLEAN NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `product_attributes_attribute_id_idx`(`attribute_id`),
    UNIQUE INDEX `product_attributes_product_id_attribute_id_key`(`product_id`, `attribute_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_attribute_options` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `product_attribute_id` BIGINT UNSIGNED NOT NULL,
    `attribute_option_id` BIGINT UNSIGNED NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `product_attribute_options_attribute_option_id_idx`(`attribute_option_id`),
    UNIQUE INDEX `product_attribute_options_product_attribute_id_attribute_opt_key`(`product_attribute_id`, `attribute_option_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `attribute_options` ADD CONSTRAINT `attribute_options_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attributes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `category_attributes` ADD CONSTRAINT `category_attributes_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `category_attributes` ADD CONSTRAINT `category_attributes_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attributes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attributes` ADD CONSTRAINT `product_attributes_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attributes` ADD CONSTRAINT `product_attributes_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attributes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attribute_options` ADD CONSTRAINT `product_attribute_options_product_attribute_id_fkey` FOREIGN KEY (`product_attribute_id`) REFERENCES `product_attributes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attribute_options` ADD CONSTRAINT `product_attribute_options_attribute_option_id_fkey` FOREIGN KEY (`attribute_option_id`) REFERENCES `attribute_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Data: carry the old specs, flavor and material over ─────────────────────

-- staging rows: (product, label, value, position)
CREATE TABLE `_attribute_import` (
    `product_id` BIGINT UNSIGNED NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `value` VARCHAR(255) NOT NULL,
    `position` INTEGER NOT NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `_attribute_import` (`product_id`, `label`, `value`, `position`)
SELECT `product_id`, TRIM(`label`), TRIM(`value`), `sort_order`
FROM `product_specs`
WHERE TRIM(`label`) <> '' AND TRIM(`value`) <> '';

-- the dedicated columns win over a spec row with the same label
DELETE `i` FROM `_attribute_import` `i` JOIN `products` `p` ON `p`.`id` = `i`.`product_id`
WHERE `i`.`label` = 'طعم' AND `p`.`flavor` IS NOT NULL AND TRIM(`p`.`flavor`) <> '';
INSERT INTO `_attribute_import` (`product_id`, `label`, `value`, `position`)
SELECT `id`, 'طعم', TRIM(`flavor`), -2 FROM `products` WHERE `flavor` IS NOT NULL AND TRIM(`flavor`) <> '';

DELETE `i` FROM `_attribute_import` `i` JOIN `products` `p` ON `p`.`id` = `i`.`product_id`
WHERE `i`.`label` = 'جنس' AND `p`.`material` IS NOT NULL AND TRIM(`p`.`material`) <> '';
INSERT INTO `_attribute_import` (`product_id`, `label`, `value`, `position`)
SELECT `id`, 'جنس', TRIM(`material`), -1 FROM `products` WHERE `material` IS NOT NULL AND TRIM(`material`) <> '';

-- attributes: one per label, ordered by where the label usually appeared
INSERT INTO `attributes` (`name`, `slug`, `type`, `is_filterable`, `sort_order`)
SELECT
    `label`,
    LOWER(REPLACE(REPLACE(`label`, ' ', '-'), CHAR(0xE2808C USING utf8mb4), '-')),
    IF(`label` IN ('طعم', 'جنس'), 'SELECT', 'TEXT'),
    `label` IN ('طعم', 'جنس'),
    ROW_NUMBER() OVER (ORDER BY MIN(`position`), COUNT(*) DESC, `label`)
FROM `_attribute_import`
GROUP BY `label`;

-- yes/no labels become checkboxes
UPDATE `attributes` `a`
SET `a`.`type` = 'CHECKBOX'
WHERE `a`.`type` = 'TEXT'
  AND NOT EXISTS (
      SELECT 1 FROM `_attribute_import` `i`
      WHERE `i`.`label` = `a`.`name` AND `i`.`value` NOT IN ('بله', 'خیر', 'دارد', 'ندارد', 'آری')
  );

-- options of the select attributes, most used first
INSERT INTO `attribute_options` (`attribute_id`, `value`, `sort_order`)
SELECT `a`.`id`, LEFT(`i`.`value`, 100), ROW_NUMBER() OVER (PARTITION BY `a`.`id` ORDER BY COUNT(*) DESC, LEFT(`i`.`value`, 100))
FROM `_attribute_import` `i`
JOIN `attributes` `a` ON `a`.`name` = `i`.`label` AND `a`.`type` = 'SELECT'
GROUP BY `a`.`id`, LEFT(`i`.`value`, 100);

-- each category gets the attributes its products used
INSERT INTO `category_attributes` (`category_id`, `attribute_id`, `sort_order`)
SELECT `p`.`category_id`, `a`.`id`, MIN(`a`.`sort_order`)
FROM `_attribute_import` `i`
JOIN `products` `p` ON `p`.`id` = `i`.`product_id`
JOIN `attributes` `a` ON `a`.`name` = `i`.`label`
GROUP BY `p`.`category_id`, `a`.`id`;

-- product values
INSERT INTO `product_attributes` (`product_id`, `attribute_id`, `value_text`, `value_boolean`)
SELECT
    `i`.`product_id`,
    `a`.`id`,
    IF(`a`.`type` = 'TEXT', MIN(`i`.`value`), NULL),
    IF(`a`.`type` = 'CHECKBOX', MIN(`i`.`value`) IN ('بله', 'دارد', 'آری'), NULL)
FROM `_attribute_import` `i`
JOIN `attributes` `a` ON `a`.`name` = `i`.`label`
GROUP BY `i`.`product_id`, `a`.`id`, `a`.`type`;

INSERT INTO `product_attribute_options` (`product_attribute_id`, `attribute_option_id`)
SELECT DISTINCT `pa`.`id`, `o`.`id`
FROM `_attribute_import` `i`
JOIN `attributes` `a` ON `a`.`name` = `i`.`label` AND `a`.`type` = 'SELECT'
JOIN `product_attributes` `pa` ON `pa`.`product_id` = `i`.`product_id` AND `pa`.`attribute_id` = `a`.`id`
JOIN `attribute_options` `o` ON `o`.`attribute_id` = `a`.`id` AND `o`.`value` = LEFT(`i`.`value`, 100);

DROP TABLE `_attribute_import`;

-- ─── Drop the old structures ────────────────────────────────────────────────

-- DropForeignKey
ALTER TABLE `product_specs` DROP FOREIGN KEY `product_specs_product_id_fkey`;

-- AlterTable
ALTER TABLE `products` DROP COLUMN `flavor`,
    DROP COLUMN `material`;

-- DropTable
DROP TABLE `product_specs`;
