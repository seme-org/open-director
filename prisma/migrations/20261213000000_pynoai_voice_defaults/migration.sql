ALTER TABLE `voices`
    ALTER COLUMN `model` SET DEFAULT 'speech-2.8-turbo',
    ALTER COLUMN `provider` SET DEFAULT 'pynoai';
