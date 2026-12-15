CREATE TABLE `game_assets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`objectKey` varchar(255) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileSize` int NOT NULL,
	`contentType` varchar(120) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `game_assets_id` PRIMARY KEY(`id`),
	CONSTRAINT `game_assets_objectKey_unique` UNIQUE(`objectKey`)
);
