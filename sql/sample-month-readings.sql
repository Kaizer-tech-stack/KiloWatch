/*
   One-time LocalDB demo seed for the CANs shared in the account screenshots:
   QC 0123123311, BGC 0131231231, Antipolo 0927818041.

   Replaces mock meter readings for these CANs only. Generates 60 days of hourly
   readings so current-month billing and previous-month comparisons have data.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @StartUtc datetime2(7) = DATEADD(hour, -1440, SYSUTCDATETIME());
DECLARE @Accounts TABLE
(
    MeralcoAccountId int PRIMARY KEY,
    AccountNumber varchar(20),
    RatePerKwh decimal(10,2)
);

INSERT INTO @Accounts (MeralcoAccountId, AccountNumber, RatePerKwh)
SELECT MeralcoAccountId, AccountNumber, RatePerKwh
FROM dbo.MeralcoAccounts
WHERE AccountNumber IN ('0123123311', '0131231231', '0927818041');

IF (SELECT COUNT(*) FROM @Accounts) <> 3
    THROW 50001, 'Expected all 3 sample CANs. Check AccountNumber values before running this script.', 1;

DELETE mr
FROM dbo.MeterReadings AS mr
JOIN @Accounts AS a ON a.MeralcoAccountId = mr.MeralcoAccountId;

;WITH Hours AS
(
    SELECT 0 AS N
    UNION ALL
    SELECT N + 1 FROM Hours WHERE N < 1440
),
Usage AS
(
    SELECT a.MeralcoAccountId, a.RatePerKwh, h.N,
           DATEADD(hour, h.N, @StartUtc) AS ReadingDate,
           CONVERT(decimal(18,8), CASE WHEN h.N = 0 THEN 0
               ELSE ROUND((2.00 + ((DATEPART(hour, DATEADD(hour, h.N, @StartUtc)) % 7) * 0.25)
                    + ((a.MeralcoAccountId % 5) * 0.10)), 2) END) AS IntervalKwh
    FROM @Accounts AS a CROSS JOIN Hours AS h
),
Totals AS
(
    SELECT *, SUM(IntervalKwh) OVER
        (PARTITION BY MeralcoAccountId ORDER BY N ROWS UNBOUNDED PRECEDING) AS CumulativeKwh
    FROM Usage
)
INSERT INTO dbo.MeterReadings
    (MeralcoAccountId, ReadingDate, CumulativeKwh, IntervalKwh, EstimatedCost, SyncedAt)
SELECT MeralcoAccountId, ReadingDate, CumulativeKwh, IntervalKwh,
       ROUND(IntervalKwh * RatePerKwh, 2), SYSUTCDATETIME()
FROM Totals
OPTION (MAXRECURSION 1500);

COMMIT TRANSACTION;

SELECT a.AccountNumber, COUNT(*) AS InsertedReadings,
       MIN(mr.ReadingDate) AS FirstReadingUtc, MAX(mr.ReadingDate) AS LatestReadingUtc,
       MAX(mr.CumulativeKwh) AS LatestCumulativeKwh
FROM @Accounts AS a
JOIN dbo.MeterReadings AS mr ON mr.MeralcoAccountId = a.MeralcoAccountId
GROUP BY a.AccountNumber
ORDER BY a.AccountNumber;
