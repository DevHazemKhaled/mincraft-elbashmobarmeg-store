CREATE TABLE `game_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(128) NOT NULL,
	`status` enum('available','consumed') NOT NULL DEFAULT 'available',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`consumedAt` timestamp,
	CONSTRAINT `game_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `game_codes_code_unique` UNIQUE(`code`)
);
