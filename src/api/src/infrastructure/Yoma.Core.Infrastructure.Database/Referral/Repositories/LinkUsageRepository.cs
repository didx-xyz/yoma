using Yoma.Core.Domain.BlobProvider;
using Yoma.Core.Domain.Core;
using Yoma.Core.Domain.Core.Interfaces;
using Yoma.Core.Domain.Referral.Models;
using Yoma.Core.Infrastructure.Database.Context;
using Yoma.Core.Infrastructure.Database.Core.Repositories;
using Yoma.Core.Infrastructure.Shared.Extensions;

namespace Yoma.Core.Infrastructure.Database.Referral.Repositories
{
  public class LinkUsageRepository : BaseRepository<Entities.LinkUsage, Guid>, IRepositoryBatched<ReferralLinkUsage>
  {
    #region Constructor
    public LinkUsageRepository(ApplicationDbContext context) : base(context) { }
    #endregion

    #region Public Members
    public IQueryable<ReferralLinkUsage> Query(LockMode lockMode)
    {
      return Query().WithLock(lockMode);
    }

    public IQueryable<ReferralLinkUsage> Query()
    {
      return _context.ReferralLinkUsage.Select(entity => new ReferralLinkUsage
      {
        Id = entity.Id,
        ProgramId = entity.ProgramId,
        ProgramName = entity.Program.Name,
        ProgramSummary = entity.Program.Summary,
        ProgramDescription = entity.Program.Description,
        ProgramCompletionWindowInDays = entity.Program.CompletionWindowInDays,
        ProgramDateEnd = entity.Program.DateEnd,
        ProgramStatusId = entity.Program.StatusId,
        ProgramStatus = Enum.Parse<Domain.Referral.ProgramStatus>(entity.Program.Status.Name, true),
        ProgramImageId = entity.Program.ImageId,
        ProgramImageStorageType = entity.Program.Image == null ? null : Enum.Parse<StorageType>(entity.Program.Image.StorageType, true),
        ProgramImageLogoKey = entity.Program.Image == null ? null : entity.Program.Image.Key,
        LinkId = entity.LinkId,
        LinkName = entity.Link.Name,
        UserIdReferrer = entity.Link.UserId,
        UsernameReferrer = entity.Link.User.Email ?? entity.Link.User.PhoneNumber ?? string.Empty,
        UserDisplayNameReferrer = entity.Link.User.DisplayName ?? entity.Link.User.Email ?? entity.Link.User.PhoneNumber ?? string.Empty,
        UserEmailReferrer = entity.Link.User.Email,
        UserEmailConfirmedReferrer = entity.Link.User.EmailConfirmed,
        UserPhoneNumberReferrer = entity.Link.User.PhoneNumber,
        UserPhoneNumberConfirmedReferrer = entity.Link.User.PhoneNumberConfirmed,
        UserId = entity.UserId,
        Username = entity.User.Email ?? entity.User.PhoneNumber ?? string.Empty,
        UserDisplayName = entity.User.DisplayName ?? entity.User.Email ?? entity.User.PhoneNumber ?? string.Empty,
        UserEmail = entity.User.Email,
        UserEmailConfirmed = entity.User.EmailConfirmed,
        UserPhoneNumber = entity.User.PhoneNumber,
        UserPhoneNumberConfirmed = entity.User.PhoneNumberConfirmed,
        UserYoIDOnboarded = entity.User.YoIDOnboarded,
        StatusId = entity.StatusId,
        Status = Enum.Parse<Domain.Referral.ReferralLinkUsageStatus>(entity.Status.Name, true),
        ZltoRewardReferee = entity.ZltoRewardReferee,
        ZltoRewardReferrer = entity.ZltoRewardReferrer,
        DateInitiated = entity.DateInitiated,
        DateClaimed = entity.DateClaimed,
        DateCreated = entity.DateCreated,
        DateModified = entity.DateModified
      });
    }

    public async Task<ReferralLinkUsage> Create(ReferralLinkUsage item)
    {
      item.DateCreated = DateTimeOffset.UtcNow;
      item.DateModified = DateTimeOffset.UtcNow;

      var entity = new Entities.LinkUsage
      {
        Id = item.Id,
        ProgramId = item.ProgramId,
        LinkId = item.LinkId,
        UserId = item.UserId,
        StatusId = item.StatusId,
        DateInitiated = item.DateInitiated,
        DateClaimed = item.DateClaimed,
        DateCreated = item.DateCreated,
        DateModified = item.DateModified
      };

      _context.ReferralLinkUsage.Add(entity);
      await _context.SaveChangesAsync();

      item.Id = entity.Id;
      return item;
    }

    public async Task<List<ReferralLinkUsage>> Create(List<ReferralLinkUsage> items)
    {
      if (items == null || items.Count == 0)
        throw new ArgumentNullException(nameof(items));

      var now = DateTimeOffset.UtcNow;

      var entities = items.Select(item =>
        new Entities.LinkUsage
        {
          Id = item.Id,
          ProgramId = item.ProgramId,
          LinkId = item.LinkId,
          UserId = item.UserId,
          StatusId = item.StatusId,
          DateInitiated = item.DateInitiated,
          DateClaimed = item.DateClaimed,
          DateCreated = now,
          DateModified = now
        });

      _context.ReferralLinkUsage.AddRange(entities);
      await _context.SaveChangesAsync();

      items = [.. items.Zip(entities, (item, entity) =>
      {
        item.Id = entity.Id;
        item.DateCreated = entity.DateCreated;
        item.DateModified = entity.DateModified;
        return item;
      })];

      return items;
    }

    public async Task<ReferralLinkUsage> Update(ReferralLinkUsage item)
    {
      var entity = _context.ReferralLinkUsage.Where(o => o.Id == item.Id).SingleOrDefault()
          ?? throw new ArgumentOutOfRangeException(nameof(item), $"{nameof(Entities.LinkUsage)} with id '{item.Id}' does not exist");

      item.DateModified = DateTimeOffset.UtcNow;

      entity.StatusId = item.StatusId;
      entity.ZltoRewardReferrer = item.ZltoRewardReferrer;
      entity.ZltoRewardReferee = item.ZltoRewardReferee;
      entity.DateInitiated = item.DateInitiated;
      entity.DateClaimed = item.DateClaimed;
      entity.DateModified = item.DateModified;

      await _context.SaveChangesAsync();

      return item;
    }

    public async Task<List<ReferralLinkUsage>> Update(List<ReferralLinkUsage> items)
    {
      if (items == null || items.Count == 0)
        throw new ArgumentNullException(nameof(items));

      var itemIds = items.Select(o => o.Id).ToList();
      var entities = _context.ReferralLinkUsage.Where(o => itemIds.Contains(o.Id));

      var now = DateTimeOffset.UtcNow;

      foreach (var item in items)
      {
        var entity = entities.SingleOrDefault(o => o.Id == item.Id) ?? throw new InvalidOperationException($"{nameof(Entities.LinkUsage)} with id '{item.Id}' does not exist");

        item.DateModified = now;

        entity.StatusId = item.StatusId;
        entity.ZltoRewardReferrer = item.ZltoRewardReferrer;
        entity.ZltoRewardReferee = item.ZltoRewardReferee;
        entity.DateInitiated = item.DateInitiated;
        entity.DateClaimed = item.DateClaimed;
        entity.DateModified = item.DateModified;
      }

      _context.ReferralLinkUsage.UpdateRange(entities);
      await _context.SaveChangesAsync();

      return items;
    }

    public Task Delete(ReferralLinkUsage item)
    {
      throw new NotImplementedException();
    }

    public Task Delete(List<ReferralLinkUsage> items)
    {
      throw new NotImplementedException();
    }
    #endregion
  }
}
